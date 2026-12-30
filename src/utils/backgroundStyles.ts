import type { CSSProperties } from 'react';
import type { BackgroundStyle, PatternIntensity, ThemeMode } from '../types/nazmli';
import type { ResolvedThemeTokens } from './theme';

interface BackgroundRenderParams {
  bgStyle: BackgroundStyle;
  patternIntensity: PatternIntensity;
  theme: ThemeMode;
  tokens: Pick<ResolvedThemeTokens, 'primary' | 'gold' | 'accentRgb' | 'goldRgb'>;
}

interface AlphaProfile {
  glow: number;
  goldGlow: number;
  stroke: number;
  goldStroke: number;
  dot: number;
  dotGold: number;
  star: number;
  link: number;
}

function getAlphaProfile(
  intensity: PatternIntensity,
  theme: ThemeMode,
  forPreview = false
): AlphaProfile {
  const isLight = theme === 'light';

  if (forPreview) {
    // Previews use slightly elevated contrast floors so each motif reads clearly at thumbnail scale
    // while still visibly scaling across Subtle / Medium / Vivid.
    const previewScale = intensity === 'vivid' ? 1.24 : intensity === 'medium' ? 1.04 : 0.84;
    const lightBoost = isLight ? 1.15 : 1;
    return {
      glow: Math.min(0.46, 0.25 * previewScale * lightBoost),
      goldGlow: Math.min(0.38, 0.19 * previewScale * lightBoost),
      stroke: Math.min(0.62, 0.34 * previewScale * lightBoost),
      goldStroke: Math.min(0.52, 0.28 * previewScale * lightBoost),
      dot: Math.min(0.68, 0.42 * previewScale * lightBoost),
      dotGold: Math.min(0.56, 0.34 * previewScale * lightBoost),
      star: Math.min(0.84, 0.56 * previewScale * lightBoost),
      link: Math.min(0.44, 0.24 * previewScale * lightBoost),
    };
  }

  const base = {
    subtle: {
      glow: isLight ? 0.125 : 0.105,
      goldGlow: isLight ? 0.085 : 0.068,
      stroke: isLight ? 0.085 : 0.062,
      goldStroke: isLight ? 0.065 : 0.046,
      dot: isLight ? 0.22 : 0.18,
      dotGold: isLight ? 0.16 : 0.13,
      star: isLight ? 0.22 : 0.19,
      link: isLight ? 0.082 : 0.058,
    },
    medium: {
      glow: isLight ? 0.195 : 0.165,
      goldGlow: isLight ? 0.135 : 0.105,
      stroke: isLight ? 0.145 : 0.105,
      goldStroke: isLight ? 0.105 : 0.078,
      dot: isLight ? 0.34 : 0.28,
      dotGold: isLight ? 0.25 : 0.21,
      star: isLight ? 0.34 : 0.31,
      link: isLight ? 0.135 : 0.095,
    },
    vivid: {
      glow: isLight ? 0.285 : 0.245,
      goldGlow: isLight ? 0.195 : 0.155,
      stroke: isLight ? 0.22 : 0.165,
      goldStroke: isLight ? 0.165 : 0.125,
      dot: isLight ? 0.48 : 0.42,
      dotGold: isLight ? 0.36 : 0.31,
      star: isLight ? 0.48 : 0.44,
      link: isLight ? 0.2 : 0.145,
    },
  }[intensity];

  return base;
}

function f(num: number): string {
  return Number(num.toFixed(3)).toString();
}

function buildSvgDataUrl(svgBody: string): string {
  return `url("data:image/svg+xml,${svgBody}")`;
}

function buildBackgroundLayers(
  params: BackgroundRenderParams,
  forPreview: boolean
): CSSProperties {
  const { bgStyle, patternIntensity, theme, tokens } = params;
  const a = getAlphaProfile(patternIntensity, theme, forPreview);
  const pEnc = encodeURIComponent(tokens.primary);
  const gEnc = encodeURIComponent(tokens.gold);
  const isLight = theme === 'light';

  if (bgStyle === 'plain') {
    const topSheen = isLight ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.028)';
    const bottomDepth = isLight
      ? `rgba(${tokens.accentRgb}, ${f(a.glow * 0.24)})`
      : 'rgba(0,0,0,0.14)';
    const zenithWhisper = `rgba(${tokens.accentRgb}, ${f(a.glow * 0.22)})`;
    return {
      backgroundImage: `radial-gradient(ellipse 90% 52% at 50% 0%, ${zenithWhisper} 0%, transparent 72%), linear-gradient(180deg, ${topSheen} 0%, transparent 44%, ${bottomDepth} 100%)`,
      backgroundSize: '100% 100%, 100% 100%',
    };
  }

  if (bgStyle === 'soft-glow') {
    const g1 = a.glow;
    const g2 = a.goldGlow;
    return {
      backgroundImage: [
        `radial-gradient(ellipse 84% 66% at 14% 10%, rgba(${tokens.accentRgb}, ${f(g1 * 1.24)}) 0%, rgba(${tokens.accentRgb}, ${f(g1 * 0.82)}) 22%, rgba(${tokens.accentRgb}, ${f(g1 * 0.42)}) 46%, rgba(${tokens.accentRgb}, ${f(g1 * 0.14)}) 70%, transparent 92%)`,
        `radial-gradient(ellipse 74% 62% at 88% 20%, rgba(${tokens.goldRgb}, ${f(g2 * 1.38)}) 0%, rgba(${tokens.goldRgb}, ${f(g2 * 0.78)}) 26%, rgba(${tokens.goldRgb}, ${f(g2 * 0.28)}) 54%, transparent 86%)`,
        `radial-gradient(ellipse 88% 58% at 52% 98%, rgba(${tokens.accentRgb}, ${f(g1 * 0.76)}) 0%, rgba(${tokens.accentRgb}, ${f(g1 * 0.34)}) 38%, rgba(${tokens.accentRgb}, ${f(g1 * 0.08)}) 66%, transparent 90%)`,
        `radial-gradient(ellipse 56% 48% at 16% 88%, rgba(${tokens.goldRgb}, ${f(g2 * 0.72)}) 0%, rgba(${tokens.goldRgb}, ${f(g2 * 0.22)}) 48%, transparent 82%)`,
        `linear-gradient(140deg, rgba(${tokens.accentRgb}, ${f(g1 * 0.18)}) 0%, transparent 50%, rgba(${tokens.goldRgb}, ${f(g2 * 0.2)}) 100%)`,
      ].join(', '),
      backgroundSize: '100% 100%',
    };
  }

  if (bgStyle === 'moving-glow') {
    // Base atmospheric depth behind the sweeping compositor-animated orbital layers
    const g1 = a.glow;
    const g2 = a.goldGlow;
    if (forPreview) {
      return {
        backgroundImage: [
          `radial-gradient(ellipse 78% 66% at 22% 24%, rgba(${tokens.accentRgb}, ${f(g1 * 1.32)}) 0%, rgba(${tokens.accentRgb}, ${f(g1 * 0.56)}) 44%, transparent 80%)`,
          `radial-gradient(ellipse 72% 62% at 80% 74%, rgba(${tokens.goldRgb}, ${f(g2 * 1.38)}) 0%, rgba(${tokens.goldRgb}, ${f(g2 * 0.52)}) 44%, transparent 80%)`,
          `radial-gradient(ellipse 54% 48% at 78% 22%, rgba(${tokens.accentRgb}, ${f(g1 * 0.62)}) 0%, transparent 74%)`,
        ].join(', '),
        backgroundSize: '100% 100%',
      };
    }
    return {
      backgroundImage: [
        `radial-gradient(ellipse 88% 62% at 50% 6%, rgba(${tokens.accentRgb}, ${f(g1 * 0.48)}) 0%, transparent 74%)`,
        `radial-gradient(ellipse 76% 52% at 78% 92%, rgba(${tokens.goldRgb}, ${f(g2 * 0.42)}) 0%, transparent 74%)`,
      ].join(', '),
      backgroundSize: '100% 100%',
    };
  }

  if (bgStyle === 'dots') {
    const tileSize = forPreview ? 14 : 24;
    const dotSvg = buildSvgDataUrl(
      `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'>` +
        `<circle cx='6' cy='6' r='0.95' fill='${pEnc}' fill-opacity='${f(a.dot)}'/>` +
        `<circle cx='18' cy='18' r='0.95' fill='${pEnc}' fill-opacity='${f(a.dot * 0.9)}'/>` +
        `<circle cx='18' cy='6' r='0.7' fill='${gEnc}' fill-opacity='${f(a.dotGold)}'/>` +
        `<circle cx='6' cy='18' r='0.7' fill='${gEnc}' fill-opacity='${f(a.dotGold * 0.85)}'/>` +
      `</svg>`
    );
    return {
      backgroundImage: [
        `radial-gradient(ellipse 74% 52% at 50% 0%, rgba(${tokens.accentRgb}, ${f(a.glow * 0.82)}) 0%, transparent 72%)`,
        `radial-gradient(ellipse 52% 40% at 86% 90%, rgba(${tokens.goldRgb}, ${f(a.goldGlow * 0.68)}) 0%, transparent 70%)`,
        dotSvg,
      ].join(', '),
      backgroundSize: `100% 100%, 100% 100%, ${tileSize}px ${tileSize}px`,
    };
  }

  if (bgStyle === 'grid') {
    const tileSize = forPreview ? 32 : 96;
    const swMajor = forPreview ? '1.25' : '0.85';
    const swMinor = forPreview ? '0.85' : '0.55';
    const swTick = forPreview ? '1.5' : '1.0';
    const gridSvg = buildSvgDataUrl(
      `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'>` +
        `<g fill='none'>` +
          `<path d='M24 0V96M48 0V96M72 0V96M0 24H96M0 48H96M0 72H96' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.44)}' stroke-width='${swMinor}'/>` +
          `<path d='M0 0H96M0 0V96' stroke='${pEnc}' stroke-opacity='${f(a.stroke)}' stroke-width='${swMajor}'/>` +
          `<path d='M0 3.5V0H3.5M92.5 0H96V3.5M0 92.5V96H3.5' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 1.45)}' stroke-width='${swTick}' stroke-linecap='round'/>` +
        `</g>` +
      `</svg>`
    );
    return {
      backgroundImage: [
        `radial-gradient(ellipse 68% 48% at 20% 0%, rgba(${tokens.accentRgb}, ${f(a.glow * 0.8)}) 0%, transparent 70%)`,
        `radial-gradient(ellipse 56% 42% at 88% 92%, rgba(${tokens.goldRgb}, ${f(a.goldGlow * 0.72)}) 0%, transparent 70%)`,
        gridSvg,
      ].join(', '),
      backgroundSize: `100% 100%, 100% 100%, ${tileSize}px ${tileSize}px`,
    };
  }

  if (bgStyle === 'waves') {
    const tileW = forPreview ? 96 : 240;
    const tileH = forPreview ? 48 : 120;
    const swPrimary = forPreview ? '1.8' : '1.05';
    const swGold = forPreview ? '1.5' : '0.85';
    const swSoft = forPreview ? '1.2' : '0.7';
    // Exact C1 Bezier periodicity across x = 0..240
    const wavesSvg = buildSvgDataUrl(
      `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='120' viewBox='0 0 240 120'>` +
        `<g fill='none' stroke-linecap='round'>` +
          `<path d='M0 20 C40 4 80 4 120 20 C160 36 200 36 240 20' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 1.15)}' stroke-width='${swPrimary}'/>` +
          `<path d='M0 48 C40 62 80 62 120 48 C160 34 200 34 240 48' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 1.1)}' stroke-width='${swGold}'/>` +
          `<path d='M0 78 C40 64 80 64 120 78 C160 92 200 92 240 78' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.78)}' stroke-width='${swSoft}'/>` +
          `<path d='M0 104 C40 114 80 114 120 104 C160 94 200 94 240 104' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 0.72)}' stroke-width='${swSoft}'/>` +
        `</g>` +
      `</svg>`
    );
    return {
      backgroundImage: [
        `radial-gradient(ellipse 76% 48% at 50% 0%, rgba(${tokens.accentRgb}, ${f(a.glow * 0.85)}) 0%, transparent 72%)`,
        `radial-gradient(ellipse 62% 44% at 86% 18%, rgba(${tokens.goldRgb}, ${f(a.goldGlow * 0.75)}) 0%, transparent 68%)`,
        wavesSvg,
      ].join(', '),
      backgroundSize: `100% 100%, 100% 100%, ${tileW}px ${tileH}px`,
    };
  }

  if (bgStyle === 'constellation') {
    const primaryTile = forPreview ? 96 : 210;
    const dustTile = forPreview ? 62 : 130;
    const lineW = forPreview ? '1.2' : '0.75';
    const arcW = forPreview ? '1.1' : '0.7';
    const constellationSvg = buildSvgDataUrl(
      `<svg xmlns='http://www.w3.org/2000/svg' width='210' height='210' viewBox='0 0 210 210'>` +
        `<g fill='none'>` +
          `<path d='M32 42 L94 64 L148 34 M94 64 L124 128 L178 152 M26 146 L76 168 L124 128' stroke='${pEnc}' stroke-opacity='${f(a.link)}' stroke-width='${lineW}' stroke-linecap='round' stroke-linejoin='round'/>` +
          `<path d='M48 18 A128 128 0 0 1 186 92' stroke='${gEnc}' stroke-opacity='${f(a.link * 0.72)}' stroke-width='${arcW}' stroke-dasharray='3 6'/>` +
          `<circle cx='94' cy='64' r='5' fill='${gEnc}' fill-opacity='${f(a.star * 0.2)}'/>` +
          `<circle cx='124' cy='128' r='4.5' fill='${pEnc}' fill-opacity='${f(a.star * 0.18)}'/>` +
          `<circle cx='32' cy='42' r='1.7' fill='${pEnc}' fill-opacity='${f(a.star)}'/>` +
          `<circle cx='94' cy='64' r='2.1' fill='${gEnc}' fill-opacity='${f(a.star)}'/>` +
          `<circle cx='148' cy='34' r='1.4' fill='${pEnc}' fill-opacity='${f(a.star * 0.9)}'/>` +
          `<circle cx='124' cy='128' r='1.9' fill='${pEnc}' fill-opacity='${f(a.star)}'/>` +
          `<circle cx='178' cy='152' r='1.5' fill='${gEnc}' fill-opacity='${f(a.star * 0.92)}'/>` +
          `<circle cx='26' cy='146' r='1.3' fill='${gEnc}' fill-opacity='${f(a.star * 0.88)}'/>` +
          `<circle cx='76' cy='168' r='1.6' fill='${pEnc}' fill-opacity='${f(a.star * 0.9)}'/>` +
          `<path d='M168 78 L170 84 L176 86 L170 88 L168 94 L166 88 L160 86 L166 84 Z' fill='${gEnc}' fill-opacity='${f(a.star * 0.92)}'/>` +
          `<path d='M58 106 L59.6 110.4 L64 112 L59.6 113.6 L58 118 L56.4 113.6 L52 112 L56.4 110.4 Z' fill='${pEnc}' fill-opacity='${f(a.star * 0.85)}'/>` +
        `</g>` +
      `</svg>`
    );
    const stardustSvg = buildSvgDataUrl(
      `<svg xmlns='http://www.w3.org/2000/svg' width='130' height='130' viewBox='0 0 130 130'>` +
        `<g fill='none'>` +
          `<circle cx='18' cy='26' r='0.95' fill='${pEnc}' fill-opacity='${f(a.star * 0.62)}'/>` +
          `<circle cx='88' cy='22' r='1.1' fill='${gEnc}' fill-opacity='${f(a.star * 0.58)}'/>` +
          `<circle cx='52' cy='74' r='0.9' fill='${pEnc}' fill-opacity='${f(a.star * 0.56)}'/>` +
          `<circle cx='112' cy='96' r='1.0' fill='${pEnc}' fill-opacity='${f(a.star * 0.6)}'/>` +
          `<circle cx='34' cy='110' r='1.1' fill='${gEnc}' fill-opacity='${f(a.star * 0.54)}'/>` +
        `</g>` +
      `</svg>`
    );
    return {
      backgroundImage: [
        `radial-gradient(ellipse 68% 48% at 46% 0%, rgba(${tokens.accentRgb}, ${f(a.glow * 0.92)}) 0%, transparent 74%)`,
        `radial-gradient(ellipse 52% 40% at 88% 14%, rgba(${tokens.goldRgb}, ${f(a.goldGlow * 0.84)}) 0%, transparent 68%)`,
        constellationSvg,
        stardustSvg,
      ].join(', '),
      backgroundSize: `100% 100%, 100% 100%, ${primaryTile}px ${primaryTile}px, ${dustTile}px ${dustTile}px`,
    };
  }

  if (bgStyle === 'lattice') {
    const tileSize = forPreview ? 32 : 80;
    const swPrimary = forPreview ? '1.35' : '0.85';
    const swGold = forPreview ? '1.25' : '0.8';
    const latticeSvg = buildSvgDataUrl(
      `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'>` +
        `<g fill='none' stroke-linecap='round' stroke-linejoin='round'>` +
          `<path d='M40 0 L80 40 L40 80 L0 40 Z' stroke='${pEnc}' stroke-opacity='${f(a.stroke)}' stroke-width='${swPrimary}'/>` +
          `<path d='M40 12 L68 40 L40 68 L12 40 Z' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.58)}' stroke-width='${swPrimary}'/>` +
          `<path d='M20 20 H60 V60 H20 Z' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.52)}' stroke-width='${swPrimary}'/>` +
          `<path d='M40 24 C43.5 34 46 36.5 56 40 C46 43.5 43.5 46 40 56 C36.5 46 34 43.5 24 40 C34 36.5 36.5 34 40 24 Z' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 1.15)}' stroke-width='${swGold}'/>` +
          `<circle cx='40' cy='40' r='2.2' fill='${gEnc}' fill-opacity='${f(a.goldStroke * 1.3)}'/>` +
          `<circle cx='0' cy='0' r='2.2' fill='${gEnc}' fill-opacity='${f(a.goldStroke)}'/>` +
          `<circle cx='80' cy='0' r='2.2' fill='${gEnc}' fill-opacity='${f(a.goldStroke)}'/>` +
          `<circle cx='0' cy='80' r='2.2' fill='${gEnc}' fill-opacity='${f(a.goldStroke)}'/>` +
          `<circle cx='80' cy='80' r='2.2' fill='${gEnc}' fill-opacity='${f(a.goldStroke)}'/>` +
        `</g>` +
      `</svg>`
    );
    return {
      backgroundImage: [
        `radial-gradient(ellipse 68% 46% at 50% 0%, rgba(${tokens.accentRgb}, ${f(a.glow * 0.85)}) 0%, transparent 72%)`,
        `radial-gradient(ellipse 52% 38% at 86% 12%, rgba(${tokens.goldRgb}, ${f(a.goldGlow * 0.78)}) 0%, transparent 66%)`,
        latticeSvg,
      ].join(', '),
      backgroundSize: `100% 100%, 100% 100%, ${tileSize}px ${tileSize}px`,
    };
  }

  if (bgStyle === 'rings') {
    const tileSize = forPreview ? 64 : 160;
    const swPrimary = forPreview ? '1.35' : '0.85';
    const swGold = forPreview ? '1.25' : '0.8';
    // Interlocking astrolabe rings bridging center (80,80) and all four corners
    const ringsSvg = buildSvgDataUrl(
      `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'>` +
        `<g fill='none'>` +
          `<circle cx='80' cy='80' r='52' stroke='${pEnc}' stroke-opacity='${f(a.stroke)}' stroke-width='${swPrimary}'/>` +
          `<circle cx='80' cy='80' r='34' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke)}' stroke-width='${swGold}' stroke-dasharray='3 5'/>` +
          `<circle cx='80' cy='80' r='14' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.88)}' stroke-width='${swPrimary}'/>` +
          `<circle cx='0' cy='0' r='52' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.78)}' stroke-width='${swPrimary}'/>` +
          `<circle cx='160' cy='0' r='52' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.78)}' stroke-width='${swPrimary}'/>` +
          `<circle cx='0' cy='160' r='52' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.78)}' stroke-width='${swPrimary}'/>` +
          `<circle cx='160' cy='160' r='52' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.78)}' stroke-width='${swPrimary}'/>` +
          `<circle cx='0' cy='0' r='26' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 0.9)}' stroke-width='${swGold}'/>` +
          `<circle cx='160' cy='0' r='26' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 0.9)}' stroke-width='${swGold}'/>` +
          `<circle cx='0' cy='160' r='26' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 0.9)}' stroke-width='${swGold}'/>` +
          `<circle cx='160' cy='160' r='26' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 0.9)}' stroke-width='${swGold}'/>` +
          `<circle cx='80' cy='28' r='2' fill='${gEnc}' fill-opacity='${f(a.goldStroke * 1.45)}'/>` +
          `<circle cx='132' cy='80' r='1.7' fill='${pEnc}' fill-opacity='${f(a.stroke * 1.3)}'/>` +
          `<circle cx='80' cy='80' r='2.2' fill='${gEnc}' fill-opacity='${f(a.goldStroke * 1.35)}'/>` +
        `</g>` +
      `</svg>`
    );
    return {
      backgroundImage: [
        `radial-gradient(ellipse 68% 48% at 50% 0%, rgba(${tokens.accentRgb}, ${f(a.glow * 0.88)}) 0%, transparent 72%)`,
        `radial-gradient(ellipse 52% 40% at 84% 16%, rgba(${tokens.goldRgb}, ${f(a.goldGlow * 0.82)}) 0%, transparent 66%)`,
        ringsSvg,
      ].join(', '),
      backgroundSize: `100% 100%, 100% 100%, ${tileSize}px ${tileSize}px`,
    };
  }

  // Default: 'geometric' — Interlocking Khatam Octagram & Rosette Tessellation
  const tileSize = forPreview ? 34 : 96;
  const swPrimary = forPreview ? '1.35' : '0.82';
  const swGold = forPreview ? '1.2' : '0.78';
  const geometricSvg = buildSvgDataUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'>` +
      `<g fill='none' stroke-linecap='round' stroke-linejoin='round'>` +
        `<rect x='27' y='27' width='42' height='42' stroke='${pEnc}' stroke-opacity='${f(a.stroke)}' stroke-width='${swPrimary}'/>` +
        `<path d='M48 18 L78 48 L48 78 L18 48 Z' stroke='${pEnc}' stroke-opacity='${f(a.stroke)}' stroke-width='${swPrimary}'/>` +
        `<path d='M48 34 L53 43 L62 48 L53 53 L48 62 L43 53 L34 48 L43 43 Z' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 1.15)}' stroke-width='${swGold}'/>` +
        `<circle cx='48' cy='48' r='2.2' fill='${gEnc}' fill-opacity='${f(a.goldStroke * 1.4)}'/>` +
        `<path d='M48 0 V18 M48 78 V96 M0 48 H18 M78 48 H96' stroke='${pEnc}' stroke-opacity='${f(a.stroke * 0.65)}' stroke-width='${swPrimary}'/>` +
        `<path d='M0 14 L14 0 M82 0 L96 14 M0 82 L14 96 M82 96 L96 82' stroke='${gEnc}' stroke-opacity='${f(a.goldStroke * 0.85)}' stroke-width='${swGold}'/>` +
      `</g>` +
    `</svg>`
  );
  return {
    backgroundImage: [
      `radial-gradient(ellipse 62% 46% at 28% 0%, rgba(${tokens.accentRgb}, ${f(a.glow * 0.9)}) 0%, transparent 72%)`,
      `radial-gradient(ellipse 50% 38% at 86% 10%, rgba(${tokens.goldRgb}, ${f(a.goldGlow * 0.85)}) 0%, transparent 66%)`,
      geometricSvg,
    ].join(', '),
    backgroundSize: `100% 100%, 100% 100%, ${tileSize}px ${tileSize}px`,
  };
}

export function getCanvasBackgroundStyle(params: BackgroundRenderParams): CSSProperties {
  return buildBackgroundLayers(params, false);
}

export function getBackgroundPreviewStyle(params: BackgroundRenderParams): CSSProperties {
  return buildBackgroundLayers(params, true);
}
