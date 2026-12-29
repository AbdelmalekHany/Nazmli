import { CITY_COORDS } from '../data/defaults';
import type { AsrMethod, CalculationMethod, CityPreset, PrayerSchedule } from '../types/nazmli';

const METHOD_PARAMS: Record<CalculationMethod, { fajr: number; isha: number; ishaMinutes?: number }> = {
  egypt: { fajr: 19.5, isha: 17.5 },
  'umm-al-qura': { fajr: 18.5, isha: 0, ishaMinutes: 90 },
  mwl: { fajr: 18, isha: 17 },
  isna: { fajr: 15, isha: 15 },
};

const dtr = (d: number) => (d * Math.PI) / 180;
const rtd = (r: number) => (r * 180) / Math.PI;

function fixHour(h: number): number {
  let res = h % 24;
  if (res < 0) res += 24;
  return res;
}

function formatTime(hoursFloat: number): string {
  const totalMin = Math.round(fixHour(hoursFloat) * 60) % (24 * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function calculatePrayerTimes(params: {
  date?: Date;
  city: CityPreset;
  customLat: number;
  customLng: number;
  customTimezone: number;
  method: CalculationMethod;
  asrMethod: AsrMethod;
}): PrayerSchedule {
  const date = params.date ?? new Date();
  const coords =
    params.city === 'custom'
      ? { lat: params.customLat, lng: params.customLng, tz: params.customTimezone }
      : CITY_COORDS[params.city];

  const lat = coords.lat;
  const lng = coords.lng;
  const tz = coords.tz;

  let y = date.getFullYear();
  let m = date.getMonth() + 1;
  const d = date.getDate();
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;

  const D = jd - 2451545.0;
  const g = (357.529 + 0.98560028 * D) % 360;
  const q = (280.459 + 0.98564736 * D) % 360;
  const L = (q + 1.915 * Math.sin(dtr(g)) + 0.02 * Math.sin(dtr(2 * g))) % 360;
  const e = 23.439 - 0.00000036 * D;
  const ra = rtd(Math.atan2(Math.cos(dtr(e)) * Math.sin(dtr(L)), Math.cos(dtr(L)))) / 15;
  const eqt = q / 15 - fixHour(ra);
  const decl = rtd(Math.asin(Math.sin(dtr(e)) * Math.sin(dtr(L))));

  const midday = fixHour(12 + tz - lng / 15 - eqt);

  const hourAngleFor = (angleDeg: number): number => {
    const cosH =
      (Math.sin(dtr(angleDeg)) - Math.sin(dtr(lat)) * Math.sin(dtr(decl))) /
      (Math.cos(dtr(lat)) * Math.cos(dtr(decl)));
    const clamped = Math.max(-1, Math.min(1, cosH));
    return rtd(Math.acos(clamped)) / 15;
  };

  const methodCfg = METHOD_PARAMS[params.method];
  const fajr = midday - hourAngleFor(-methodCfg.fajr);
  const sunrise = midday - hourAngleFor(-0.833);
  const dhuhr = midday + 1 / 60;

  const shadowFactor = params.asrMethod === 'hanafi' ? 2 : 1;
  const asrAngle = rtd(Math.atan(1 / (shadowFactor + Math.tan(dtr(Math.abs(lat - decl))))));
  const asr = midday + hourAngleFor(asrAngle);

  const maghrib = midday + hourAngleFor(-0.833);
  const isha = methodCfg.ishaMinutes
    ? maghrib + methodCfg.ishaMinutes / 60
    : midday + hourAngleFor(-methodCfg.isha);

  const nowMin = date.getHours() * 60 + date.getMinutes();
  const entries: Array<{ key: PrayerSchedule['nextPrayer']['key']; label: string; labelAr: string; val: number }> = [
    { key: 'fajr', label: 'Fajr', labelAr: 'الفجر', val: fajr },
    { key: 'dhuhr', label: 'Dhuhr', labelAr: 'الظهر', val: dhuhr },
    { key: 'asr', label: 'Asr', labelAr: 'العصر', val: asr },
    { key: 'maghrib', label: 'Maghrib', labelAr: 'المغرب', val: maghrib },
    { key: 'isha', label: 'Isha', labelAr: 'العشاء', val: isha },
  ];

  let next = entries.find((entry) => Math.round(fixHour(entry.val) * 60) > nowMin);
  let minutesUntil = 0;
  if (next) {
    minutesUntil = Math.round(fixHour(next.val) * 60) - nowMin;
  } else {
    next = entries[0];
    minutesUntil = 24 * 60 - nowMin + Math.round(fixHour(next.val) * 60);
  }

  return {
    fajr: formatTime(fajr),
    sunrise: formatTime(sunrise),
    dhuhr: formatTime(dhuhr),
    asr: formatTime(asr),
    maghrib: formatTime(maghrib),
    isha: formatTime(isha),
    nextPrayer: {
      key: next.key,
      label: next.label,
      labelAr: next.labelAr,
      time: formatTime(next.val),
      minutesUntil,
    },
  };
}

export function formatCountdown(minutes: number, isAr = false): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (isAr) {
    return h > 0 ? `${h} س ${m} د` : `${m} د`;
  }
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatHijriDate(locale: 'en' | 'ar' = 'en', date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA-u-ca-islamic' : 'en-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return locale === 'ar' ? '١٤ جمادى الآخرة ١٤٤٨ هـ' : '14 Jumada al-Thani 1448 AH';
  }
}
