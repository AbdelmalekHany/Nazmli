export type DayPhase = 'night' | 'dawn' | 'day' | 'dusk';

export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/** Coarse sky phase from local time. Drives the hero sky and page haze. */
export function getDayPhase(date: Date): DayPhase {
  const m = minutesOfDay(date);
  if (m >= 270 && m < 450) return 'dawn'; // 04:30 - 07:30
  if (m >= 450 && m < 990) return 'day'; // 07:30 - 16:30
  if (m >= 990 && m < 1170) return 'dusk'; // 16:30 - 19:30
  return 'night';
}

export interface Celestial {
  body: 'sun' | 'moon';
  /** 0 at the horizon where it rises, 1 where it sets. */
  progress: number;
}

/** The sun crosses the arc 06:00 - 18:00, the moon 18:00 - 06:00. */
export function getCelestial(date: Date): Celestial {
  const m = minutesOfDay(date);
  if (m >= 360 && m < 1080) {
    return { body: 'sun', progress: (m - 360) / 720 };
  }
  return { body: 'moon', progress: ((m - 1080 + 1440) % 1440) / 720 };
}

/** Fraction of the local day that has elapsed (0..1). */
export function getDayElapsed(date: Date): number {
  return minutesOfDay(date) / 1440;
}
