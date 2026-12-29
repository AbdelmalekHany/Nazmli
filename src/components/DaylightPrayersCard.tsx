import { useId, useMemo } from 'react';
import type { PrayerKey, PrayerSchedule } from '../types/nazmli';
import { formatCountdown } from '../utils/prayerTimes';
import { Icon } from './Icon';

// ---------------------------------------------------------------------------
// Curve & Sky Configuration (easy to tweak in one place)
// ---------------------------------------------------------------------------
const SVG_W = 800;
const SVG_H = 220;
const CURVE_BASE_Y = 192;
const CURVE_PEAK_Y = 40;
const CURVE_AMPLITUDE = CURVE_BASE_Y - CURVE_PEAK_Y;
const BELL_CENTER_X = 400;
const BELL_SIGMA = 152;
const DAY_MINUTES = 24 * 60;

/** Single shared bell-curve function aligning sky fill, glow stroke, nodes, drops & marker. */
function getCurveY(x: number): number {
  if (!Number.isFinite(x)) return CURVE_BASE_Y;
  const z = (x - BELL_CENTER_X) / BELL_SIGMA;
  return CURVE_BASE_Y - CURVE_AMPLITUDE * Math.exp(-0.5 * z * z);
}

/** Graceful HH:MM parser that never produces NaN. */
function safeTimeToMinutes(value: string | undefined, fallback: number): number {
  if (!value || typeof value !== 'string') return fallback;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return fallback;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return fallback;
  }
  return hh * 60 + mm;
}

function formatClock12(minutes: number, isAr: boolean): string {
  const clamped = ((Math.round(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const hhStr = String(h12).padStart(2, '0');
  const mmStr = String(m).padStart(2, '0');
  const suffix = h24 < 12 ? (isAr ? 'ص' : 'AM') : isAr ? 'م' : 'PM';
  return `${hhStr}:${mmStr} ${suffix}`;
}

type SlotKey = PrayerKey | 'sunrise';

interface NodeTheme {
  stroke: string;
  fill: string;
  icon: string;
  drop: string;
}

const NODE_THEMES: Record<SlotKey, NodeTheme> = {
  fajr: {
    stroke: '#7083b8',
    fill: '#131d36',
    icon: '#9fb2e8',
    drop: '#6c80ba',
  },
  sunrise: {
    stroke: '#e5b158',
    fill: '#2c2214',
    icon: '#f4c973',
    drop: '#e5b158',
  },
  dhuhr: {
    stroke: '#7cc4ff',
    fill: '#13283d',
    icon: '#ffd463',
    drop: '#7dc6ff',
  },
  asr: {
    stroke: '#e59a5b',
    fill: '#2c1f16',
    icon: '#f4b06a',
    drop: '#e59a5b',
  },
  maghrib: {
    stroke: '#e37352',
    fill: '#2d1a16',
    icon: '#f28c68',
    drop: '#e37352',
  },
  isha: {
    stroke: '#606ea1',
    fill: '#121931',
    icon: '#94a4d6',
    drop: '#5e6da1',
  },
};

const NODE_ANCHOR_X: Record<SlotKey, number> = {
  fajr: 142,
  sunrise: 266,
  dhuhr: 400,
  asr: 520,
  maghrib: 616,
  isha: 704,
};

const SKY_GRADIENT_STOPS: Array<{ offset: string; color: string; opacity?: number }> = [
  { offset: '0%', color: '#1b2b58', opacity: 0.94 },
  { offset: '15%', color: '#2e3e72', opacity: 0.95 },
  { offset: '25%', color: '#d48f3f', opacity: 0.98 },
  { offset: '34%', color: '#f2bd5c', opacity: 1 },
  { offset: '42%', color: '#70b7ea', opacity: 1 },
  { offset: '50%', color: '#61baff', opacity: 1 },
  { offset: '59%', color: '#7ab6e8', opacity: 1 },
  { offset: '69%', color: '#ee9b56', opacity: 1 },
  { offset: '78%', color: '#e87246', opacity: 0.98 },
  { offset: '87%', color: '#584478', opacity: 0.94 },
  { offset: '94%', color: '#243260', opacity: 0.92 },
  { offset: '100%', color: '#18244a', opacity: 0.92 },
];

const STROKE_GRADIENT_STOPS: Array<{ offset: string; color: string }> = [
  { offset: '0%', color: '#485a8f' },
  { offset: '18%', color: '#6f7eaa' },
  { offset: '28%', color: '#e4b362' },
  { offset: '38%', color: '#f3d796' },
  { offset: '50%', color: '#c4e6ff' },
  { offset: '61%', color: '#f4c082' },
  { offset: '74%', color: '#ef8658' },
  { offset: '87%', color: '#6f679c' },
  { offset: '100%', color: '#404f80' },
];

const AMBIENT_STARS: Array<{ x: number; y: number; r: number; o: number; dur: number; delay: number; cross?: boolean }> = [
  { x: 46, y: 48, r: 1.35, o: 0.72, dur: 3.8, delay: 0.1 },
  { x: 76, y: 96, r: 3.5, o: 0.62, dur: 4.9, delay: 1.3, cross: true },
  { x: 168, y: 42, r: 1.15, o: 0.65, dur: 3.5, delay: 0.7 },
  { x: 184, y: 78, r: 2.8, o: 0.54, dur: 4.4, delay: 2.1, cross: true },
  { x: 34, y: 126, r: 1.0, o: 0.48, dur: 5.1, delay: 0.4 },
  { x: 146, y: 108, r: 1.1, o: 0.45, dur: 4.2, delay: 1.8 },
  { x: 212, y: 36, r: 1.0, o: 0.42, dur: 3.9, delay: 2.6 },
  { x: 312, y: 30, r: 1.05, o: 0.4, dur: 4.6, delay: 0.9 },
  { x: 492, y: 28, r: 1.0, o: 0.38, dur: 4.1, delay: 1.5 },
  { x: 616, y: 34, r: 1.1, o: 0.46, dur: 3.7, delay: 2.2 },
  { x: 656, y: 66, r: 3.5, o: 0.64, dur: 5.0, delay: 0.5, cross: true },
  { x: 716, y: 46, r: 1.35, o: 0.7, dur: 3.6, delay: 1.7 },
  { x: 752, y: 92, r: 3.2, o: 0.58, dur: 4.5, delay: 2.8, cross: true },
  { x: 696, y: 112, r: 1.1, o: 0.48, dur: 4.3, delay: 1.1 },
  { x: 764, y: 144, r: 1.0, o: 0.42, dur: 4.8, delay: 0.3 },
];

/** Maps current time smoothly across the piecewise-linear prayer anchors on [22, 778]. */
function mapTimeToCurveX(
  nowMin: number,
  anchors: Array<{ min: number; x: number }>
): number {
  const safeNow = Math.max(0, Math.min(DAY_MINUTES, Number.isFinite(nowMin) ? nowMin : 0));
  const points: Array<{ min: number; x: number }> = [
    { min: 0, x: 22 },
    ...anchors,
    { min: DAY_MINUTES, x: SVG_W - 22 },
  ];

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (safeNow <= b.min) {
      const span = Math.max(1, b.min - a.min);
      const t = Math.max(0, Math.min(1, (safeNow - a.min) / span));
      return a.x + (b.x - a.x) * t;
    }
  }
  return SVG_W - 22;
}

/** Keeps the current-time medallion cleanly separated from neighboring prayer badges. */
function avoidNodeCollisions(
  rawX: number,
  nodes: Array<{ x: number }>,
  minGap = 36
): number {
  let x = Math.max(24, Math.min(SVG_W - 24, rawX));
  for (const node of nodes) {
    const dx = x - node.x;
    if (Math.abs(dx) < minGap) {
      const pushLeft = dx < 0 || (dx === 0 && node.x > SVG_W / 2);
      const candidate = pushLeft ? node.x - minGap : node.x + minGap;
      x = candidate < 24 ? node.x + minGap : candidate > SVG_W - 24 ? node.x - minGap : candidate;
    }
  }
  return Math.max(24, Math.min(SVG_W - 24, x));
}

/** Crisp geometric celestial icons shared by both the arc badges and the bottom cards. */
function CelestialIcon({
  kind,
  size = 15,
  color = 'currentColor',
}: {
  kind: SlotKey;
  size?: number;
  color?: string;
}) {
  switch (kind) {
    case 'fajr':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M15.8 14.9A6.2 6.2 0 0 1 9.1 5.6a6.7 6.7 0 1 0 9.3 9.3 6 6 0 0 1-2.6 0Z"
            fill={color}
            fillOpacity="0.2"
            stroke={color}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 5.2l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4Z"
            fill={color}
          />
        </svg>
      );
    case 'sunrise':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M7.5 16a4.5 4.5 0 0 1 9 0" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.8" />
          <path d="M4 16h16M7 19h10" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M12 6.5v2.2M6.8 9.2l1.5 1.5M17.2 9.2l-1.5 1.5M4.5 12.6l1.7.4M19.5 12.6l-1.7.4" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'dhuhr':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" fill={color} stroke={color} strokeWidth="1.4" />
          <path
            d="M12 3.2v2.4M12 18.4v2.4M3.2 12h2.4M18.4 12h2.4M5.8 5.8l1.7 1.7M16.5 16.5l1.7 1.7M18.2 5.8l-1.7 1.7M7.5 16.5l-1.7 1.7"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'asr':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="3.9" fill={color} fillOpacity="0.88" stroke={color} strokeWidth="1.4" />
          <path
            d="M12 4.2v2M12 17.8v2M4.2 12h2M17.8 12h2M6.5 6.5l1.4 1.4M16.1 16.1l1.4 1.4M17.5 6.5l-1.4 1.4M7.9 16.1l-1.4 1.4"
            stroke={color}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'maghrib':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M7.5 15.5a4.5 4.5 0 0 1 9 0" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.8" />
          <path d="M4 15.5h16M7.2 18.6h9.6" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M12 7v2.4M6.9 9.5l1.5 1.4M17.1 9.5l-1.5 1.4" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'isha':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M16.2 15.4A6.4 6.4 0 0 1 9 5.5a6.9 6.9 0 1 0 9.5 9.6c-.7.2-1.5.3-2.3.3Z"
            fill={color}
            fillOpacity="0.22"
            stroke={color}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export interface DaylightPrayersCardProps {
  prayers: PrayerSchedule;
  nowMinutes: number;
  cityLabel: string;
  prayedToday: PrayerKey[];
  isAr: boolean;
  onTogglePrayer: (key: PrayerKey) => void;
  onOpenPreferences: () => void;
  onOpenToday?: () => void;
}

export function DaylightPrayersCard({
  prayers,
  nowMinutes,
  cityLabel,
  prayedToday,
  isAr,
  onTogglePrayer,
  onOpenPreferences,
  onOpenToday,
}: DaylightPrayersCardProps) {
  const uid = useId().replace(/:/g, '');
  const idSkyGrad = `nzSkyGrad-${uid}`;
  const idStrokeGrad = `nzStrokeGrad-${uid}`;
  const idMaskGrad = `nzMaskGrad-${uid}`;
  const idSkyMask = `nzSkyMask-${uid}`;
  const idAreaClip = `nzAreaClip-${uid}`;
  const idArcBloom = `nzArcBloom-${uid}`;
  const idDawnPool = `nzDawnPool-${uid}`;
  const idDayPool = `nzDayPool-${uid}`;
  const idDuskPool = `nzDuskPool-${uid}`;
  const idTooltipShadow = `nzTipShadow-${uid}`;
  const idBackdrop = `nzSkyBg-${uid}`;
  const idMidGlow = `nzMidGlow-${uid}`;
  const idCurGlow = `nzCurGlow-${uid}`;

  const safeNow = Number.isFinite(nowMinutes) ? Math.max(0, Math.min(DAY_MINUTES - 1, nowMinutes)) : 0;

  const slots = useMemo(() => {
    const mins: Record<SlotKey, number> = {
      fajr: safeTimeToMinutes(prayers?.fajr, 317),
      sunrise: safeTimeToMinutes(prayers?.sunrise, 409),
      dhuhr: safeTimeToMinutes(prayers?.dhuhr, 717),
      asr: safeTimeToMinutes(prayers?.asr, 884),
      maghrib: safeTimeToMinutes(prayers?.maghrib, 1022),
      isha: safeTimeToMinutes(prayers?.isha, 1105),
    };
    const items: Array<{ key: SlotKey; label: string; time: string; min: number }> = [
      { key: 'fajr', label: isAr ? 'الفجر' : 'Fajr', time: prayers?.fajr || '05:17', min: mins.fajr },
      { key: 'sunrise', label: isAr ? 'الشروق' : 'Sunrise', time: prayers?.sunrise || '06:49', min: mins.sunrise },
      { key: 'dhuhr', label: isAr ? 'الظهر' : 'Dhuhr', time: prayers?.dhuhr || '11:57', min: mins.dhuhr },
      { key: 'asr', label: isAr ? 'العصر' : 'Asr', time: prayers?.asr || '14:44', min: mins.asr },
      { key: 'maghrib', label: isAr ? 'المغرب' : 'Maghrib', time: prayers?.maghrib || '17:02', min: mins.maghrib },
      { key: 'isha', label: isAr ? 'العشاء' : 'Isha', time: prayers?.isha || '18:25', min: mins.isha },
    ];
    return { mins, items };
  }, [prayers, isAr]);

  const { curvePath, areaPath } = useMemo(() => {
    const samples = 110;
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const x = (SVG_W * i) / samples;
      const y = getCurveY(x);
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    const line = pts.join(' ');
    const area = `${line} L ${SVG_W} ${SVG_H} L 0 ${SVG_H} Z`;
    return { curvePath: line, areaPath: area };
  }, []);

  const nodeCoords = useMemo(() => {
    return slots.items.map((slot) => {
      const x = NODE_ANCHOR_X[slot.key];
      const y = getCurveY(x);
      return { ...slot, x, y };
    });
  }, [slots]);

  const curX = useMemo(() => {
    const sorted = [...nodeCoords].sort((a, b) => a.min - b.min).map((n) => ({ min: n.min, x: n.x }));
    const rawX = mapTimeToCurveX(safeNow, sorted);
    return avoidNodeCollisions(rawX, nodeCoords, 36);
  }, [safeNow, nodeCoords]);
  const curY = getCurveY(curX);

  const windowInfo = useMemo(() => {
    const m = slots.mins;
    if (safeNow < m.fajr) return { range: isAr ? 'الليل ← الفجر' : 'Night → Fajr window', short: isAr ? 'نافذة الليل' : 'Night Window', isNight: true };
    if (safeNow < m.sunrise) return { range: isAr ? 'الفجر ← الشروق' : 'Fajr → Sunrise window', short: isAr ? 'نافذة الفجر' : 'Dawn Window', isNight: false };
    if (safeNow < m.dhuhr) return { range: isAr ? 'الشروق ← الظهر' : 'Sunrise → Dhuhr window', short: isAr ? 'نافذة الضحى' : 'Morning Window', isNight: false };
    if (safeNow < m.asr) return { range: isAr ? 'الظهر ← العصر' : 'Dhuhr → Asr window', short: isAr ? 'نافذة الظهر' : 'Midday Window', isNight: false };
    if (safeNow < m.maghrib) return { range: isAr ? 'العصر ← المغرب' : 'Asr → Maghrib window', short: isAr ? 'نافذة العصر' : 'Afternoon Window', isNight: false };
    if (safeNow < m.isha) return { range: isAr ? 'المغرب ← العشاء' : 'Maghrib → Isha window', short: isAr ? 'نافذة الغروب' : 'Dusk Window', isNight: true };
    return { range: isAr ? 'العشاء ← الفجر' : 'Isha → Fajr window', short: isAr ? 'نافذة الليل' : 'Night Window', isNight: true };
  }, [safeNow, slots.mins, isAr]);

  // Dynamic sky atmosphere matching the current time of day
  const skyTheme = useMemo(() => {
    const m = slots.mins;
    if (safeNow < m.fajr || safeNow >= m.isha) {
      return {
        bgStops: ['#070d1a', '#0f1b32', '#142340', '#161b33', '#09101d'],
        midGlow: '#3b6cb7',
        midGlowAlpha: 0.22,
        curGlow: '#6ca0e6',
        curGlowAlpha: 0.2,
        starAlpha: 1,
        moonAlpha: 0.72,
        cloudAlpha: 0.1,
        curveAlpha: 0.74,
        cardBg: '#09101d',
      };
    }
    if (safeNow < m.sunrise) {
      const progress = (safeNow - m.fajr) / Math.max(1, m.sunrise - m.fajr);
      return {
        bgStops: ['#131936', '#25274e', '#3c2e4d', '#492c3c', '#181a33'],
        midGlow: '#f2a359',
        midGlowAlpha: 0.34,
        curGlow: '#f6ba6e',
        curGlowAlpha: 0.3,
        starAlpha: Math.max(0.2, 0.65 - progress * 0.42),
        moonAlpha: Math.max(0.15, 0.45 - progress * 0.28),
        cloudAlpha: 0.28,
        curveAlpha: 0.9,
        cardBg: '#171b36',
      };
    }
    if (safeNow < m.dhuhr) {
      return {
        bgStops: ['#14365b', '#1e5385', '#2a72ad', '#265c8f', '#183a60'],
        midGlow: '#68c1ff',
        midGlowAlpha: 0.4,
        curGlow: '#8ad4ff',
        curGlowAlpha: 0.32,
        starAlpha: 0,
        moonAlpha: 0,
        cloudAlpha: 0.48,
        curveAlpha: 0.96,
        cardBg: '#163a61',
      };
    }
    if (safeNow < m.asr) {
      return {
        bgStops: ['#184775', '#2467a0', '#3183c2', '#286ea8', '#1b4a78'],
        midGlow: '#7dd3fc',
        midGlowAlpha: 0.46,
        curGlow: '#bae6fd',
        curGlowAlpha: 0.34,
        starAlpha: 0,
        moonAlpha: 0,
        cloudAlpha: 0.56,
        curveAlpha: 1,
        cardBg: '#1b4e7f',
      };
    }
    if (safeNow < m.maghrib) {
      return {
        bgStops: ['#193055', '#2e4a71', '#4d546d', '#614744', '#232944'],
        midGlow: '#f5a756',
        midGlowAlpha: 0.36,
        curGlow: '#f8b96c',
        curGlowAlpha: 0.3,
        starAlpha: 0.12,
        moonAlpha: 0.12,
        cloudAlpha: 0.42,
        curveAlpha: 0.94,
        cardBg: '#223556',
      };
    }
    // Dusk (Maghrib -> Isha)
    return {
      bgStops: ['#111834', '#28254d', '#482c4c', '#572a39', '#161730'],
      midGlow: '#ef7a4b',
      midGlowAlpha: 0.34,
      curGlow: '#f49060',
      curGlowAlpha: 0.28,
      starAlpha: 0.62,
      moonAlpha: 0.52,
      cloudAlpha: 0.22,
      curveAlpha: 0.86,
      cardBg: '#1a1b38',
    };
  }, [safeNow, slots.mins]);

  const clock12 = formatClock12(safeNow, isAr);
  const nextPrayerKey = prayers?.nextPrayer?.key ?? 'fajr';
  const nextPrayerLabel = isAr ? prayers?.nextPrayer?.labelAr || 'الفجر' : prayers?.nextPrayer?.label || 'Fajr';
  const nextCountdown = formatCountdown(Math.max(0, prayers?.nextPrayer?.minutesUntil ?? 0), isAr);
  const loggedCount = prayedToday.filter((k) => k === 'fajr' || k === 'dhuhr' || k === 'asr' || k === 'maghrib' || k === 'isha').length;

  // Floating tooltip geometry clamped inside SVG bounds and lifted clear of neighboring prayer badges
  const pillW = 98;
  const pillH = 26;
  const pillLeft = Math.max(12, Math.min(SVG_W - pillW - 12, curX - pillW / 2));
  const flipBelow = curY < 58;
  let pillTop = flipBelow ? Math.min(SVG_H - pillH - 12, curY + 19) : Math.max(8, curY - 41);
  if (!flipBelow) {
    const overlapsNode = nodeCoords.some((n) => {
      const horiz = n.x + 20 > pillLeft && n.x - 20 < pillLeft + pillW;
      const vert = n.y + 18 > pillTop && n.y - 18 < pillTop + pillH;
      return horiz && vert;
    });
    if (overlapsNode) {
      pillTop = Math.max(8, pillTop - 15);
    }
  }
  const arrowTipX = Math.max(pillLeft + 14, Math.min(pillLeft + pillW - 14, curX));

  return (
    <section
      onClick={onOpenToday}
      role={onOpenToday ? 'button' : undefined}
      tabIndex={onOpenToday ? 0 : undefined}
      onKeyDown={
        onOpenToday
          ? (e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onOpenToday();
              }
            }
          : undefined
      }
      className={`group nz-card-glow @container relative overflow-hidden rounded-[18px] border border-nz-outline-variant/80 bg-nz-surface-low p-4 sm:p-5 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.45)] ${
        onOpenToday ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary' : ''
      }`}
      aria-label={isAr ? 'ضوء النهار والصلوات' : 'Daylight and Prayers'}
    >
      {/* Top Header Row: strict single row >=640px; compact Next pill text inside narrower columns */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-2.5">
        <div className="min-w-0 shrink">
          <div className="inline-flex items-center gap-1.5 font-label text-[10.5px] font-semibold tracking-[0.12em] uppercase text-nz-primary/90 whitespace-nowrap">
            <Icon name="light_mode" size={13} className="text-nz-primary shrink-0 transition-transform duration-200 group-hover:scale-110" />
            <span>{isAr ? 'ضوء النهار والصلوات' : 'DAYLIGHT & PRAYERS'}</span>
            {onOpenToday && (
              <Icon
                name="chevron_right"
                size={12}
                className="text-nz-primary/65 group-hover:text-nz-primary transition-all duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
              />
            )}
          </div>

          <div className="mt-1 flex flex-nowrap items-baseline gap-2 min-w-0 overflow-hidden">
            <span className="font-mono text-[22px] @[620px]:text-[26px] @[760px]:text-[32px] font-bold leading-none tracking-[-0.02em] text-nz-on-surface tabular-nums whitespace-nowrap shrink-0">
              {clock12}
            </span>
            <span className="font-body text-[11px] @[620px]:text-[12.5px] font-medium text-gold whitespace-nowrap truncate min-w-0">
              {windowInfo.range}
            </span>
          </div>
        </div>

        <div className="flex flex-nowrap items-center gap-1 @[680px]:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPreferences();
            }}
            title={isAr ? 'تغيير المدينة' : 'Change city'}
            className="inline-flex items-center gap-1 @[680px]:gap-1.5 px-2 @[680px]:px-2.5 py-0.5 @[680px]:py-1 rounded-full bg-nz-surface/90 border border-nz-outline-variant/80 text-nz-on-surface hover:border-nz-primary/50 hover:text-nz-primary font-label text-[10px] @[680px]:text-[11px] font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Icon name="location" size={11.5} className="text-nz-on-surface-variant shrink-0" />
            <span>{cityLabel}</span>
          </button>

          <div className="inline-flex items-center gap-1 @[680px]:gap-1.5 px-2 @[680px]:px-2.5 py-0.5 @[680px]:py-1 rounded-full bg-gold/12 border border-gold/45 text-gold font-label text-[10px] @[680px]:text-[11px] font-medium whitespace-nowrap shrink-0">
            <Icon name={windowInfo.isNight ? 'dark_mode' : 'light_mode'} size={11.5} className="shrink-0" />
            <span className="hidden @[760px]:inline">
              {isAr
                ? `التالي: ${nextPrayerLabel} بعد ${nextCountdown} · ${windowInfo.short}`
                : `Next: ${nextPrayerLabel} in ${nextCountdown} · ${windowInfo.short}`}
            </span>
            <span className="@[760px]:hidden">
              {isAr ? `${nextPrayerLabel} بعد ${nextCountdown}` : `${nextPrayerLabel} in ${nextCountdown}`}
            </span>
          </div>

          <span className="inline-flex items-center px-2 @[680px]:px-2.5 py-0.5 @[680px]:py-1 rounded-full bg-nz-surface/85 border border-nz-outline-variant/75 text-nz-on-surface-variant font-mono text-[10px] @[680px]:text-[11px] font-medium tabular-nums whitespace-nowrap shrink-0">
            {loggedCount} / 5 {isAr ? 'مؤداة' : 'logged'}
          </span>
        </div>
      </div>

      {/* Bell-Curve Sky Arc */}
      <div
        className="relative mt-3 overflow-hidden rounded-[14px] border border-nz-outline-variant/70 transition-colors duration-700"
        style={{ backgroundColor: skyTheme.cardBg }}
      >
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={isAr ? 'قوس ضوء النهار ومواقيت الصلاة' : 'Daylight sky arc across prayer times'}
        >
          <defs>
            {/* Dynamic time-of-day sky backdrop */}
            <linearGradient id={idBackdrop} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={skyTheme.bgStops[0]} />
              <stop offset="28%" stopColor={skyTheme.bgStops[1]} />
              <stop offset="50%" stopColor={skyTheme.bgStops[2]} />
              <stop offset="72%" stopColor={skyTheme.bgStops[3]} />
              <stop offset="100%" stopColor={skyTheme.bgStops[4]} />
            </linearGradient>

            {/* Ambient horizon radiance behind sky curve */}
            <radialGradient id={idMidGlow} cx="50%" cy="62%" r="52%">
              <stop offset="0%" stopColor={skyTheme.midGlow} stopOpacity={skyTheme.midGlowAlpha} />
              <stop offset="55%" stopColor={skyTheme.midGlow} stopOpacity={skyTheme.midGlowAlpha * 0.35} />
              <stop offset="100%" stopColor={skyTheme.cardBg} stopOpacity="0" />
            </radialGradient>

            {/* Subtle atmospheric spotlight following the current time position */}
            <radialGradient
              id={idCurGlow}
              cx={curX}
              cy={Math.max(40, curY)}
              r="180"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor={skyTheme.curGlow} stopOpacity={skyTheme.curGlowAlpha} />
              <stop offset="55%" stopColor={skyTheme.curGlow} stopOpacity={skyTheme.curGlowAlpha * 0.28} />
              <stop offset="100%" stopColor={skyTheme.curGlow} stopOpacity="0" />
            </radialGradient>

            {/* Horizontal sky color gradient */}
            <linearGradient id={idSkyGrad} x1="0" y1="0" x2={SVG_W} y2="0" gradientUnits="userSpaceOnUse">
              {SKY_GRADIENT_STOPS.map((s) => (
                <stop key={s.offset} offset={s.offset} stopColor={s.color} stopOpacity={s.opacity ?? 1} />
              ))}
            </linearGradient>

            {/* Luminous shifting stroke gradient */}
            <linearGradient id={idStrokeGrad} x1="0" y1="0" x2={SVG_W} y2="0" gradientUnits="userSpaceOnUse">
              {STROKE_GRADIENT_STOPS.map((s) => (
                <stop key={s.offset} offset={s.offset} stopColor={s.color} />
              ))}
            </linearGradient>

            {/* Vertical fade mask so sky glow fills the curve warmly before melting at horizon */}
            <linearGradient id={idMaskGrad} x1="0" y1="30" x2="0" y2={SVG_H} gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="56%" stopColor="#ffffff" stopOpacity="0.9" />
              <stop offset="82%" stopColor="#ffffff" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.04" />
            </linearGradient>

            <mask id={idSkyMask} maskUnits="userSpaceOnUse" x="0" y="0" width={SVG_W} height={SVG_H}>
              <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={`url(#${idMaskGrad})`} />
            </mask>

            <clipPath id={idAreaClip}>
              <path d={areaPath} />
            </clipPath>

            <filter id={idArcBloom} x="-10%" y="-40%" width="120%" height="180%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <radialGradient id={idDawnPool} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f5be58" stopOpacity="0.46" />
              <stop offset="65%" stopColor="#d9913b" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#d9913b" stopOpacity="0" />
            </radialGradient>

            <radialGradient id={idDayPool} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#72c7ff" stopOpacity="0.48" />
              <stop offset="62%" stopColor="#4c9be0" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#4c9be0" stopOpacity="0" />
            </radialGradient>

            <radialGradient id={idDuskPool} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f4844f" stopOpacity="0.46" />
              <stop offset="65%" stopColor="#c95d3d" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#c95d3d" stopOpacity="0" />
            </radialGradient>

            <filter id={idTooltipShadow} x="-25%" y="-35%" width="150%" height="190%">
              <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#000000" floodOpacity="0.55" />
            </filter>
          </defs>

          {/* 1. Time-of-day dynamic sky canvas */}
          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={`url(#${idBackdrop})`} />
          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={`url(#${idMidGlow})`} />
          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={`url(#${idCurGlow})`} />

          {/* 2. Twinkling stars & softly glowing crescent moon (visible at night, dawn, dusk) */}
          {skyTheme.starAlpha > 0 && (
            <g opacity={skyTheme.starAlpha} aria-hidden="true">
              {AMBIENT_STARS.map((st, idx) => (
                <g key={idx} transform={`translate(${st.x}, ${st.y})`}>
                  {st.cross ? (
                    <path
                      d={`M 0 ${-st.r * 1.4} L ${st.r * 0.35} ${-st.r * 0.35} L ${st.r * 1.4} 0 L ${st.r * 0.35} ${st.r * 0.35} L 0 ${st.r * 1.4} L ${-st.r * 0.35} ${st.r * 0.35} L ${-st.r * 1.4} 0 L ${-st.r * 0.35} ${-st.r * 0.35} Z`}
                      fill="#e0eeff"
                      className="nz-sky-star"
                      style={{
                        ['--star-min' as string]: (st.o * 0.35).toFixed(2),
                        ['--star-max' as string]: st.o.toFixed(2),
                        ['--star-dur' as string]: `${st.dur}s`,
                        ['--star-delay' as string]: `${st.delay}s`,
                      }}
                    />
                  ) : (
                    <circle
                      cx={0}
                      cy={0}
                      r={st.r}
                      fill="#e0eeff"
                      className="nz-sky-star"
                      style={{
                        ['--star-min' as string]: (st.o * 0.3).toFixed(2),
                        ['--star-max' as string]: st.o.toFixed(2),
                        ['--star-dur' as string]: `${st.dur}s`,
                        ['--star-delay' as string]: `${st.delay}s`,
                      }}
                    />
                  )}
                </g>
              ))}
            </g>
          )}
          {skyTheme.moonAlpha > 0 && (
            <g opacity={skyTheme.moonAlpha} className="nz-moon-glow" aria-hidden="true">
              <path
                d="M 118 42 A 12 12 0 1 0 132 58 A 9.5 9.5 0 1 1 118 42 Z"
                fill="#dbeafe"
                opacity="0.58"
              />
            </g>
          )}

          {/* 3. Sky gradient fill under bell curve, masked to melt smoothly at horizon */}
          <path d={areaPath} fill={`url(#${idSkyGrad})`} fillOpacity={skyTheme.curveAlpha} mask={`url(#${idSkyMask})`} />
          {/* Subtle atmospheric radial pools inside the bell curve for silky amber -> blue -> coral glow */}
          <g clipPath={`url(#${idAreaClip})`} aria-hidden="true">
            <ellipse cx="268" cy="140" rx="145" ry="96" fill={`url(#${idDawnPool})`} />
            <ellipse cx="400" cy="112" rx="168" ry="108" fill={`url(#${idDayPool})`} />
            <ellipse cx="595" cy="150" rx="135" ry="88" fill={`url(#${idDuskPool})`} />
          </g>

          {/* 4. Soft drifting clouds layered inside the daytime blue zone under the curve */}
          <g clipPath={`url(#${idAreaClip})`} opacity={skyTheme.cloudAlpha} fill="#edf6ff" aria-hidden="true">
            <path
              className="nz-sky-cloud"
              d="M 294 126 C 294 118 304 112 315 113 C 321 102 338 98 352 106 C 362 104 373 111 374 120 C 382 121 388 126 388 131 L 288 131 C 288 128 291 126 294 126 Z"
            />
            <path
              className="nz-sky-cloud-slow"
              d="M 412 104 C 412 96 422 90 433 92 C 440 81 459 79 472 88 C 483 86 495 94 495 104 C 503 105 509 110 509 115 L 404 115 C 404 110 407 105 412 104 Z"
            />
            <path
              className="nz-sky-cloud"
              d="M 340 154 C 340 148 349 144 358 145 C 364 137 377 136 386 142 C 394 141 402 146 403 153 L 336 154 Z"
              opacity="0.6"
            />
          </g>

          {/* 5. Vertical dashed drop lines from each prayer node */}
          <g aria-hidden="true">
            {nodeCoords.map((node) => {
              const theme = NODE_THEMES[node.key];
              const isNext = node.key === nextPrayerKey;
              return (
                <line
                  key={`drop-${node.key}`}
                  x1={node.x}
                  y1={node.y + 16}
                  x2={node.x}
                  y2={SVG_H - 2}
                  stroke={isNext ? 'var(--nz-gold)' : theme.drop}
                  strokeOpacity={isNext ? 0.64 : 0.36}
                  strokeWidth={isNext ? 1.25 : 1.05}
                  strokeDasharray="3 3.5"
                />
              );
            })}
            {/* Current-time dashed vertical line */}
            <line
              x1={curX}
              y1={curY + 11}
              x2={curX}
              y2={SVG_H - 2}
              stroke="var(--nz-primary-container)"
              strokeOpacity="0.55"
              strokeWidth="1.2"
              strokeDasharray="3 3.5"
            />
          </g>

          {/* 6. Soft outer bloom + crisp core glowing curve stroke */}
          <path
            d={curvePath}
            fill="none"
            stroke={`url(#${idStrokeGrad})`}
            strokeWidth="6.5"
            strokeOpacity="0.46"
            strokeLinecap="round"
            filter={`url(#${idArcBloom})`}
          />
          <path
            d={curvePath}
            fill="none"
            stroke={`url(#${idStrokeGrad})`}
            strokeWidth="2.7"
            strokeLinecap="round"
          />

          {/* 7. Circular prayer icon badges sitting directly on the curve */}
          {nodeCoords.map((node) => {
            const theme = NODE_THEMES[node.key];
            const isSunrise = node.key === 'sunrise';
            const isNext = !isSunrise && node.key === nextPrayerKey;
            const isLogged = !isSunrise && prayedToday.includes(node.key as PrayerKey);
            const ringColor = isLogged ? 'var(--nz-primary-container)' : isNext ? 'var(--nz-gold)' : theme.stroke;
            const iconColor = isLogged ? 'var(--nz-primary-container)' : isNext ? 'var(--nz-gold)' : theme.icon;

            return (
              <g key={`node-${node.key}`} transform={`translate(${node.x.toFixed(1)}, ${node.y.toFixed(1)})`}>
                {isNext && (
                  <circle
                    r="20.5"
                    fill="none"
                    stroke="var(--nz-gold)"
                    strokeOpacity="0.42"
                    strokeWidth="1.2"
                    className="nz-dome-glint"
                  />
                )}
                <circle r="15.5" fill={theme.fill} fillOpacity="0.94" stroke={ringColor} strokeWidth="1.7" />
                <g transform="translate(-8.5, -8.5)">
                  <CelestialIcon kind={node.key} size={17} color={iconColor} />
                </g>
                {isLogged && (
                  <g transform="translate(11, -11)">
                    <circle r="5.5" fill="#0d1724" stroke="var(--nz-primary-container)" strokeWidth="1.2" />
                    <path d="M -2.3 0 L -0.7 1.7 L 2.5 -1.6" fill="none" stroke="var(--nz-primary-container)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                )}
              </g>
            );
          })}

          {/* 8. Clean animated current-time medallion styled harmoniously with prayer badges */}
          <g transform={`translate(${curX.toFixed(1)}, ${curY.toFixed(1)})`}>
            <circle
              cx={0}
              cy={0}
              r="11"
              fill="none"
              stroke="var(--nz-primary-container)"
              strokeWidth="1.35"
              className="nz-now-ring"
            />
            <circle
              cx={0}
              cy={0}
              r="10"
              fill="#0b1322"
              fillOpacity="0.94"
              stroke="var(--nz-primary-container)"
              strokeWidth="1.8"
            />
            <circle
              cx={0}
              cy={0}
              r="4.2"
              fill="var(--nz-primary-container)"
              className="nz-now-dot"
            />
            <circle cx={0} cy={0} r="1.5" fill="#ffffff" fillOpacity="0.9" />
          </g>

          {/* 9. Floating clamped current-time pill tooltip */}
          <g filter={`url(#${idTooltipShadow})`}>
            {/* Pointer triangle */}
            {flipBelow ? (
              <path
                d={`M ${arrowTipX - 5} ${pillTop + 1} L ${arrowTipX} ${pillTop - 5.5} L ${arrowTipX + 5} ${pillTop + 1} Z`}
                fill="#0f172a"
                stroke="var(--nz-primary-container)"
                strokeOpacity="0.6"
                strokeWidth="0.9"
              />
            ) : (
              <path
                d={`M ${arrowTipX - 5} ${pillTop + pillH - 1} L ${arrowTipX} ${pillTop + pillH + 5.5} L ${arrowTipX + 5} ${pillTop + pillH - 1} Z`}
                fill="#0f172a"
                stroke="var(--nz-primary-container)"
                strokeOpacity="0.6"
                strokeWidth="0.9"
              />
            )}
            <rect
              x={pillLeft}
              y={pillTop}
              width={pillW}
              height={pillH}
              rx={pillH / 2}
              fill="#0b1322"
              stroke="var(--nz-primary-container)"
              strokeOpacity="0.6"
              strokeWidth="1.1"
            />
            {/* Tiny clock icon inside pill */}
            <g transform={`translate(${pillLeft + 10}, ${pillTop + 7})`} fill="none" stroke="var(--nz-primary-container)" strokeWidth="1.45" strokeLinecap="round">
              <circle cx="6" cy="6" r="4.8" />
              <path d="M6 3.5V6L7.8 7.1" />
            </g>
            <text
              x={pillLeft + 27}
              y={pillTop + 16.5}
              fill="#f1f5f9"
              fontSize="11.2"
              fontWeight="600"
              fontFamily={isAr ? '"Noto Sans Arabic", "Segoe UI", Tahoma, sans-serif' : 'Courier Prime, ui-monospace, monospace'}
              letterSpacing="0.01em"
              direction="ltr"
              textAnchor="start"
            >
              {clock12}
            </text>
          </g>
        </svg>
      </div>

      {/* Bottom 6-Card Prayer Strip */}
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {slots.items.map((slot) => {
          const isSunrise = slot.key === 'sunrise';
          const isNext = !isSunrise && nextPrayerKey === slot.key;
          const isPast = safeNow >= slot.min;
          const isLogged = !isSunrise && prayedToday.includes(slot.key as PrayerKey);
          const theme = NODE_THEMES[slot.key];

          const statusText = isSunrise
            ? isPast
              ? isAr ? 'مضى' : 'Passed'
              : isAr ? 'قريباً' : 'Soon'
            : isLogged
              ? isAr ? 'مؤداة' : 'Logged'
              : isNext
                ? nextCountdown
                : isPast
                  ? isAr ? 'تسجيل' : 'Log'
                  : isAr ? 'قادمة' : 'Upcoming';

          const iconColor = isLogged ? 'var(--nz-primary)' : isNext ? 'var(--nz-gold)' : theme.icon;

          return (
            <button
              key={slot.key}
              type="button"
              disabled={isSunrise}
              onClick={(e) => {
                e.stopPropagation();
                if (!isSunrise) onTogglePrayer(slot.key as PrayerKey);
              }}
              aria-pressed={isSunrise ? undefined : isLogged}
              title={
                isSunrise
                  ? isAr ? 'وقت الشروق (غير قابل للتسجيل)' : 'Sunrise marker (not logged)'
                  : isLogged
                    ? isAr ? `إلغاء تسجيل ${slot.label}` : `Unmark ${slot.label}`
                    : !isPast
                      ? isAr
                        ? `لم يحن وقت ${slot.label} بعد (${slot.time})`
                        : `${slot.label} has not started yet (${slot.time})`
                      : isAr ? `تسجيل ${slot.label}` : `Log ${slot.label}`
              }
              className={`min-w-0 rounded-[11px] border px-2.5 py-2.5 text-start flex flex-col gap-1 transition-[border-color,background-color,box-shadow] duration-150 ${
                isLogged
                  ? 'nz-prayer-pop bg-nz-primary/12 border-nz-primary/60 shadow-[0_0_16px_-6px_rgba(var(--nz-accent-rgb),0.45)]'
                  : isNext
                    ? 'nz-next-slot-glow bg-gold/12 border-gold/70 shadow-[0_0_20px_-6px_rgba(var(--nz-gold-rgb),0.38),inset_0_0_16px_-8px_rgba(var(--nz-gold-rgb),0.22)]'
                    : 'bg-nz-surface/85 border-nz-outline-variant/80'
              } ${
                isSunrise
                  ? 'cursor-default opacity-90'
                  : 'cursor-pointer hover:border-nz-primary/65'
              }`}
            >
              <div className="flex items-center justify-between gap-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="shrink-0 flex items-center justify-center">
                    <CelestialIcon kind={slot.key} size={16} color={iconColor} />
                  </span>
                  <span
                    className={`font-label text-[11.5px] font-medium truncate ${
                      isLogged ? 'text-nz-primary' : isNext ? 'text-gold' : 'text-nz-on-surface-variant'
                    }`}
                  >
                    {slot.label}
                  </span>
                </div>
                {isLogged && (
                  <Icon name="check_circle" size={12.5} className="nz-check-pop text-nz-primary shrink-0" />
                )}
              </div>

              <span className="font-mono text-[15px] sm:text-[16px] font-bold leading-tight tracking-tight text-nz-on-surface tabular-nums whitespace-nowrap">
                {slot.time}
              </span>

              <span
                className={`font-label text-[11px] leading-tight truncate ${
                  isLogged
                    ? 'text-nz-primary font-medium'
                    : isNext
                      ? 'text-gold font-medium'
                      : 'text-nz-on-surface-variant/85'
                }`}
              >
                {statusText}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
