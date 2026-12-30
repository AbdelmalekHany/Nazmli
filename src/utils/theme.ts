import type { PreferencesState } from '../types/nazmli';

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [4, 225, 153];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return [4, 225, 153];
  return [r, g, b];
}

export function hexToRgbTuple(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return `${r}, ${g}, ${b}`;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function getLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getLuminance(hexA);
  const lumB = getLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const lig = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export function shiftHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + delta, g + delta, b + delta);
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [ar, ag, ab] = hexToRgb(hexA);
  const [br, bg, bb] = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(ar + (br - ar) * w, ag + (bg - ag) * w, ab + (bb - ab) * w);
}

/**
 * Adjusts a foreground accent color in HSL space until it satisfies at least `minRatio`
 * contrast against `bgHex`, preserving vibrant saturation instead of muting light-mode
 * colors toward gray-brown via RGB black mixing.
 */
export function ensureContrastHex(fgHex: string, bgHex: string, isDark: boolean, minRatio = 4.6): string {
  if (getContrastRatio(fgHex, bgHex) >= minRatio) return fgHex;
  const [h, s, l] = rgbToHsl(...hexToRgb(fgHex));
  const targetSat = !isDark && s >= 0.15 ? Math.min(0.84, Math.max(s, 0.56)) : s;
  let low = isDark ? l : 0.04;
  let high = isDark ? 0.96 : l;
  let best = fgHex;
  for (let i = 0; i < 18; i++) {
    const mid = (low + high) / 2;
    const candidate = hslToHex(h, targetSat, mid);
    if (getContrastRatio(candidate, bgHex) >= minRatio) {
      best = candidate;
      if (isDark) high = mid;
      else low = mid;
    } else {
      if (isDark) low = mid;
      else high = mid;
    }
  }
  return best;
}

export function pickReadableInkOnColor(fillHex: string): string {
  const darkInk = '#0A1412';
  const lightInk = '#FFFFFF';
  return getContrastRatio(darkInk, fillHex) >= getContrastRatio(lightInk, fillHex) ? darkInk : lightInk;
}

export function computeIconFilter(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 'none';
  const [r, g, b] = hexToRgb(hex);
  const [h, s] = rgbToHsl(r, g, b);

  if (s < 0.08) {
    return `saturate(${Math.max(0.08, s * 2).toFixed(2)})`;
  }

  // Native emerald clip hue in /assets/nazmli-icon.png is 158.8deg, sat 0.95
  let delta = h - 158.8;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;

  if (Math.abs(delta) < 3 && Math.abs(s - 0.95) < 0.1) return 'none';

  const satScale = Math.max(0.25, Math.min(1.15, s / 0.9));
  return `hue-rotate(${delta.toFixed(1)}deg) saturate(${satScale.toFixed(2)})`;
}

/**
 * Picks a companion accent (`--nz-gold`) that pairs naturally with the active theme & accent.
 * Keeps warm gold/orange (#E5B85C / high-contrast amber) where it shines (such as green themes
 * or warm gold accents), while selecting harmonious cool/rose companions on non-green palettes
 * instead of forcing orange onto every theme.
 */
function resolveCompanionBaseHex(bgHex: string, accentHex: string, isDark: boolean): string {
  const [ar, ag, ab] = hexToRgb(accentHex);
  const [accentHue, accentSat] = rgbToHsl(ar, ag, ab);
  const [br, bg, bb] = hexToRgb(bgHex);
  const [bgHue, bgSat] = rgbToHsl(br, bg, bb);

  const isGreenAccent = accentSat >= 0.15 && accentHue >= 95 && accentHue <= 178;
  const isGreenBg = bgSat >= 0.12 && bgHue >= 110 && bgHue <= 175;
  const isWarmGoldAccent = accentSat >= 0.18 && accentHue >= 22 && accentHue <= 68;

  if (isGreenAccent || (isGreenBg && accentSat < 0.15)) {
    return isDark ? '#E6C37A' : '#8F570A';
  }
  if (isWarmGoldAccent) {
    // Pair warm gold accents with a calm sage-emerald companion for true two-tone depth
    return isDark ? '#6FD3A7' : '#0E7654';
  }
  if (accentSat < 0.15) {
    // Neutral / monochrome accent: follow background temperature
    if (bgSat >= 0.08 && bgHue >= 25 && bgHue <= 70) {
      return isDark ? '#E6C37A' : '#8F570A';
    }
    return isDark ? '#7DD3FC' : '#0369A1';
  }
  if (accentHue > 178 && accentHue <= 240) {
    // Sky / Cyan / Blue accents -> crisp Indigo-Periwinkle companion
    return isDark ? '#97A3F8' : '#483EC4';
  }
  if (accentHue > 240 && accentHue <= 315) {
    // Lavender / Violet / Purple accents -> Warm Champagne Gold companion
    return isDark ? '#E6C37A' : '#8F570A';
  }
  // Coral / Rose / Crimson accents -> Soft Lavender-Orchid companion
  return isDark ? '#C798F7' : '#7C2DC4';
}

interface CuratedAccentPair {
  swatch: string;
  dark: string;
  light: string;
  darkInk: string;
  darkGold: string;
  lightGold: string;
  aliases: string[];
}

const CURATED_ACCENTS: CuratedAccentPair[] = [
  {
    swatch: '#36CE8F',
    dark: '#36CE8F',
    light: '#0B724E',
    darkInk: '#06291D',
    darkGold: '#E6C37A',
    lightGold: '#8F570A',
    aliases: ['#04E199', '#2CD49B', '#36CE8F'],
  },
  {
    swatch: '#E6C37A',
    dark: '#E6C37A',
    light: '#8C5808',
    darkInk: '#1F1606',
    darkGold: '#6FD3A7',
    lightGold: '#0E7654',
    aliases: ['#E5B85C', '#E6C173', '#E6C37A'],
  },
  {
    swatch: '#4ABCE8',
    dark: '#4ABCE8',
    light: '#0C6B94',
    darkInk: '#052230',
    darkGold: '#97A3F8',
    lightGold: '#483EC4',
    aliases: ['#38BDF8', '#4CBCEB', '#4ABCE8'],
  },
  {
    swatch: '#F08397',
    dark: '#F08397',
    light: '#B83350',
    darkInk: '#360B17',
    darkGold: '#C798F7',
    lightGold: '#7C2DC4',
    aliases: ['#FB7185', '#F28496', '#F08397'],
  },
  {
    swatch: '#B297F5',
    dark: '#B297F5',
    light: '#6842C7',
    darkInk: '#1A0F38',
    darkGold: '#E6C37A',
    lightGold: '#8F570A',
    aliases: ['#A78BFA', '#B096F5', '#B297F5'],
  },
];

export interface ResolvedThemeTokens {
  isDark: boolean;
  bg: string;
  surfaceLowest: string;
  surfaceLow: string;
  surface: string;
  surfaceHigh: string;
  surfaceHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  gold: string;
  onGold: string;
  goldRgb: string;
  accentRgb: string;
  tertiary: string;
  tertiaryContainer: string;
  iconFilter: string;
}

export function resolveThemeTokens(
  prefs: Pick<PreferencesState, 'theme' | 'bgColor' | 'accentColor'> & {
    secondaryColorMode?: 'auto' | 'custom';
    secondaryColor?: string;
  }
): ResolvedThemeTokens {
  const isDark = prefs.theme === 'dark';
  const bg = prefs.bgColor;
  const upperBg = bg.toUpperCase();

  let surfaceLowest: string;
  let surfaceLow: string;
  let surface: string;
  let surfaceHigh: string;
  let surfaceHighest: string;
  let onSurface: string;
  let onSurfaceVariant: string;
  let outline: string;
  let outlineVariant: string;

  const [br, bgG, bb] = hexToRgb(bg);
  const [bgHue, bgSat, bgLum] = rgbToHsl(br, bgG, bb);
  const isCustomColoredBg = bgSat >= 0.18;

  let resolvedBg = bg;

  if (isDark) {
    if (upperBg === '#0B1513' || upperBg === '#071310') {
      resolvedBg = '#071310';
      surfaceLowest = '#040D0B';
      surfaceLow = '#0C1D18';
      surface = '#10241F';
      surfaceHigh = '#162F28';
      surfaceHighest = '#1E3C34';
      onSurface = '#E6F2EE';
      onSurfaceVariant = '#9CC0B3';
      outline = '#508474';
      outlineVariant = '#1D3B32';
    } else if (upperBg === '#11151C' || upperBg === '#0D121A') {
      resolvedBg = '#0D121A';
      surfaceLowest = '#090D14';
      surfaceLow = '#131A24';
      surface = '#18202C';
      surfaceHigh = '#202A3A';
      surfaceHighest = '#293548';
      onSurface = '#E8EEF5';
      onSurfaceVariant = '#9EB0C7';
      outline = '#5F748F';
      outlineVariant = '#263345';
    } else if (upperBg === '#141416' || upperBg === '#111113') {
      resolvedBg = '#111113';
      surfaceLowest = '#0B0B0D';
      surfaceLow = '#17171A';
      surface = '#1D1D21';
      surfaceHigh = '#26262B';
      surfaceHighest = '#303036';
      onSurface = '#EFEFF2';
      onSurfaceVariant = '#A8A8B3';
      outline = '#6E6E7A';
      outlineVariant = '#2E2E35';
    } else if (isCustomColoredBg) {
      surfaceLowest = hslToHex(bgHue, Math.min(0.55, bgSat * 1.05), Math.max(0.03, bgLum - 0.025));
      surfaceLow = hslToHex(bgHue, Math.min(0.45, bgSat * 0.85), Math.min(0.28, bgLum + 0.028));
      surface = hslToHex(bgHue, Math.min(0.42, bgSat * 0.82), Math.min(0.32, bgLum + 0.048));
      surfaceHigh = hslToHex(bgHue, Math.min(0.40, bgSat * 0.78), Math.min(0.36, bgLum + 0.082));
      surfaceHighest = hslToHex(bgHue, Math.min(0.38, bgSat * 0.74), Math.min(0.40, bgLum + 0.12));
      onSurface = hslToHex(bgHue, Math.min(0.42, bgSat * 0.7), 0.93);
      onSurfaceVariant = hslToHex(bgHue, Math.min(0.3, bgSat * 0.52), 0.7);
      outlineVariant = hslToHex(bgHue, Math.min(0.32, bgSat * 0.6), Math.min(0.42, bgLum + 0.12));
      outline = ensureContrastHex(
        hslToHex(bgHue, Math.min(0.26, bgSat * 0.45), 0.48),
        surface,
        true,
        4.2
      );
    } else {
      surfaceLowest = shiftHex(bg, -6);
      surfaceLow = shiftHex(bg, 8);
      surface = shiftHex(bg, 13);
      surfaceHigh = shiftHex(bg, 22);
      surfaceHighest = shiftHex(bg, 32);
      onSurface = mixHex('#EDF2F7', bg, 0.08);
      onSurfaceVariant = mixHex('#B4C0CC', bg, 0.14);
      outline = mixHex('#85929E', bg, 0.16);
      outlineVariant = shiftHex(bg, 40);
    }
  } else if (upperBg === '#F1FCF8' || upperBg === '#F2F9F6') {
    resolvedBg = '#F2F9F6';
    surfaceLowest = '#FFFFFF';
    surfaceLow = '#EAF5F0';
    surface = '#E1EFE9';
    surfaceHigh = '#D6E8E0';
    surfaceHighest = '#C9E0D6';
    onSurface = '#0F261F';
    onSurfaceVariant = '#355C4F';
    outline = '#4A7869';
    outlineVariant = '#BDD6CB';
  } else if (upperBg === '#F4F1EA' || upperBg === '#F5F1E8') {
    resolvedBg = '#F5F1E8';
    surfaceLowest = '#FFFDF9';
    surfaceLow = '#EFE9DC';
    surface = '#E7E0D0';
    surfaceHigh = '#DED6C4';
    surfaceHighest = '#D3C9B5';
    onSurface = '#221E18';
    onSurfaceVariant = '#5A5246';
    outline = '#7D7364';
    outlineVariant = '#CFC5B2';
  } else {
    surfaceLowest = '#FFFFFF';
    surfaceLow = shiftHex(bg, -4);
    surface = shiftHex(bg, -9);
    surfaceHigh = shiftHex(bg, -15);
    surfaceHighest = shiftHex(bg, -21);
    onSurface = mixHex('#14181C', bg, 0.06);
    onSurfaceVariant = mixHex('#434C54', bg, 0.1);
    outline = mixHex('#6D767E', bg, 0.12);
    outlineVariant = shiftHex(bg, -32);
  }

  const upperAccent = prefs.accentColor.toUpperCase();
  const curatedAccent = CURATED_ACCENTS.find((item) => item.aliases.includes(upperAccent));
  const refinedAccent = curatedAccent ? curatedAccent.swatch : prefs.accentColor;

  const rawPrimary = curatedAccent
    ? isDark
      ? curatedAccent.dark
      : curatedAccent.light
    : ensureContrastHex(refinedAccent, surface, isDark, 4.6);

  const primary = isDark
    ? ensureContrastHex(rawPrimary, surface, true, 4.5)
    : ensureContrastHex(rawPrimary, surface, false, 4.6);

  const onPrimary =
    isDark && curatedAccent ? curatedAccent.darkInk : pickReadableInkOnColor(primary);
  const primaryContainer = refinedAccent;
  const onPrimaryContainer = curatedAccent ? curatedAccent.darkInk : pickReadableInkOnColor(primaryContainer);

  const autoCompanionBase = curatedAccent
    ? isDark
      ? curatedAccent.darkGold
      : curatedAccent.lightGold
    : resolveCompanionBaseHex(resolvedBg, refinedAccent, isDark);
  const companionBase =
    prefs.secondaryColorMode === 'custom' && prefs.secondaryColor
      ? prefs.secondaryColor
      : autoCompanionBase;
  const gold = isDark
    ? ensureContrastHex(companionBase, surface, true, 4.6)
    : ensureContrastHex(companionBase, surface, false, 4.6);
  const onGold =
    isDark && companionBase.toUpperCase() === '#E6C37A' ? '#1F1606' : pickReadableInkOnColor(gold);

  const secondary = isDark ? '#F28B99' : '#B83B52';
  const onSecondary = isDark ? '#4A0818' : '#FFFFFF';
  const secondaryContainer = isDark ? '#3D1A23' : '#FBE4E8';
  const onSecondaryContainer = isDark ? '#FFC5CD' : '#7A192E';

  return {
    isDark,
    bg: resolvedBg,
    surfaceLowest,
    surfaceLow,
    surface,
    surfaceHigh,
    surfaceHighest,
    onSurface,
    onSurfaceVariant,
    outline,
    outlineVariant,
    primary,
    onPrimary,
    primaryContainer,
    onPrimaryContainer,
    secondary,
    onSecondary,
    secondaryContainer,
    onSecondaryContainer,
    gold,
    onGold,
    goldRgb: hexToRgbTuple(gold),
    accentRgb: hexToRgbTuple(primary),
    tertiary: gold,
    tertiaryContainer: mixHex(gold, surface, isDark ? 0.62 : 0.78),
    iconFilter: computeIconFilter(refinedAccent),
  };
}

export function applyThemeTokensToRoot(root: HTMLElement, tokens: ResolvedThemeTokens): void {
  root.classList.toggle('dark', tokens.isDark);
  root.style.setProperty('--nz-bg', tokens.bg);
  root.style.setProperty('--nz-surface-lowest', tokens.surfaceLowest);
  root.style.setProperty('--nz-surface-low', tokens.surfaceLow);
  root.style.setProperty('--nz-surface', tokens.surface);
  root.style.setProperty('--nz-surface-high', tokens.surfaceHigh);
  root.style.setProperty('--nz-surface-highest', tokens.surfaceHighest);
  root.style.setProperty('--nz-on-surface', tokens.onSurface);
  root.style.setProperty('--nz-on-surface-variant', tokens.onSurfaceVariant);
  root.style.setProperty('--nz-outline', tokens.outline);
  root.style.setProperty('--nz-outline-variant', tokens.outlineVariant);

  root.style.setProperty('--nz-primary', tokens.primary);
  root.style.setProperty('--nz-on-primary', tokens.onPrimary);
  root.style.setProperty('--nz-primary-container', tokens.primaryContainer);
  root.style.setProperty('--nz-on-primary-container', tokens.onPrimaryContainer);

  root.style.setProperty('--nz-secondary', tokens.secondary);
  root.style.setProperty('--nz-on-secondary', tokens.onSecondary);
  root.style.setProperty('--nz-secondary-container', tokens.secondaryContainer);
  root.style.setProperty('--nz-on-secondary-container', tokens.onSecondaryContainer);

  root.style.setProperty('--nz-gold', tokens.gold);
  root.style.setProperty('--nz-on-gold', tokens.onGold);
  root.style.setProperty('--nz-gold-rgb', tokens.goldRgb);
  root.style.setProperty('--nz-tertiary', tokens.tertiary);
  root.style.setProperty('--nz-tertiary-container', tokens.tertiaryContainer);

  root.style.setProperty('--nz-accent-rgb', tokens.accentRgb);
  root.style.setProperty('--nz-icon-filter', tokens.iconFilter);
}
