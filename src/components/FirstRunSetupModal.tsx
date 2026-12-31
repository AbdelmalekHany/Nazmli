import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNazmli } from '../context/NazmliContext';
import { ACCENT_PRESETS, BG_PRESETS, CITY_COORDS } from '../data/defaults';
import { HABIT_PRESETS } from '../data/habitPresets';
import type {
  AsrMethod,
  CalculationMethod,
  CityPreset,
  DesktopIslandCollapsedContent,
  Language,
  WeekStart,
} from '../types/nazmli';
import { normalizeDesktopIslandCollapsedContent } from '../utils/islandPill';
import { calculatePrayerTimes } from '../utils/prayerTimes';
import { hexToRgb, pickReadableInkOnColor, resolveThemeTokens } from '../utils/theme';
import { CustomSelect } from './CustomSelect';
import { TimePickerField } from './DateTimePickers';
import { Icon } from './Icon';
import { NumberStepper } from './NumberStepper';

type SetupStep = 1 | 2 | 3 | 4 | 5;

interface StarterPackDef {
  id: 'islamic' | 'morning' | 'general';
  labelEn: string;
  labelAr: string;
  descEn: string;
  descAr: string;
  presetIds: string[];
  islamicOnly?: boolean;
  icon: string;
}

const STARTER_PACKS: StarterPackDef[] = [
  {
    id: 'islamic',
    labelEn: 'Islamic Essentials',
    labelAr: 'الأساسيات الإسلامية',
    descEn: 'Fajr on time · 1 page Quran · Morning Adhkar',
    descAr: 'الفجر في وقته · صفحة قرآن · أذكار الصباح',
    presetIds: ['isl-fajr', 'isl-quran-page', 'isl-morning-adhkar'],
    islamicOnly: true,
    icon: 'mosque',
  },
  {
    id: 'morning',
    labelEn: 'Calm Morning',
    labelAr: 'صباح هادئ',
    descEn: 'Drink water · Plan top 3 · No phone 20m',
    descAr: 'شرب الماء · تحديد أهم ٣ مهام · ترك الهاتف',
    presetIds: ['mor-water', 'mor-plan', 'mor-nophone'],
    icon: 'sunrise',
  },
  {
    id: 'general',
    labelEn: 'Daily Focus',
    labelAr: 'التركيز اليومي',
    descEn: 'Deep work · Read 20m · Walk 30m',
    descAr: 'جلسة عمل عميق · قراءة ٢٠د · مشي ٣٠د',
    presetIds: ['gen-deepwork', 'gen-read', 'gen-walk'],
    icon: 'bolt',
  },
];

const PACE_PRESETS = [
  { id: 'light', labelEn: 'Light', labelAr: 'خفيف', daily: 60, weekly: 10 },
  { id: 'steady', labelEn: 'Steady', labelAr: 'متوازن', daily: 90, weekly: 16 },
  { id: 'deep', labelEn: 'Deep', labelAr: 'عميق', daily: 150, weekly: 24 },
];

const METHOD_OPTIONS: Array<{ value: CalculationMethod; en: string; ar: string }> = [
  { value: 'egypt', en: 'Egyptian General Authority', ar: 'الهيئة المصرية العامة للمساحة' },
  { value: 'umm-al-qura', en: 'Umm al-Qura', ar: 'أم القرى' },
  { value: 'mwl', en: 'Muslim World League', ar: 'رابطة العالم الإسلامي' },
  { value: 'isna', en: 'ISNA (North America)', ar: 'ISNA (أمريكا الشمالية)' },
];

// Color calculations use shared resolveThemeTokens & hexToRgb utilities from ../utils/theme

function parseTimeToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm ?? '').trim());
  if (!m) return 0;
  return Math.max(0, Math.min(1439, Number(m[1]) * 60 + Number(m[2])));
}

function getMiniCurveY(x: number): number {
  const mid = 140;
  const sigma = 56;
  const base = 76;
  const peak = 16;
  const d = (x - mid) / sigma;
  return base - (base - peak) * Math.exp(-0.5 * d * d);
}

function buildMiniCurvePath(): string {
  const pts: string[] = [];
  for (let x = 0; x <= 280; x += 4) {
    const y = getMiniCurveY(x);
    pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

const MINI_CURVE_LINE = buildMiniCurvePath();
const MINI_CURVE_FILL = `${MINI_CURVE_LINE} L280,90 L0,90 Z`;

function getGreeting(isAr: boolean): string {
  const hr = new Date().getHours();
  if (hr < 12) return isAr ? 'صباح الخير' : 'Good morning';
  if (hr < 17) return isAr ? 'طاب يومك' : 'Good afternoon';
  return isAr ? 'مساء الخير' : 'Good evening';
}

function formatClock(isAr: boolean): string {
  const now = new Date();
  const h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, '0');
  const h12 = h % 12 || 12;
  const period = h < 12 ? (isAr ? 'ص' : 'AM') : isAr ? 'م' : 'PM';
  return `${String(h12).padStart(2, '0')}:${m} ${period}`;
}

export function FirstRunSetupModal() {
  const {
    data,
    setupModalOpen,
    completeOnboarding,
    skipOnboarding,
    addHabitPresets,
    updatePreferences,
  } = useNazmli();

  const [step, setStep] = useState<SetupStep>(1);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [finishing, setFinishing] = useState(false);
  const finishTimerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const latestPrefsRef = useRef(data.preferences);
  latestPrefsRef.current = data.preferences;

  const [lang, setLang] = useState<Language>(data.preferences.language);
  const [name, setName] = useState(data.preferences.userName);
  const [bgPresetName, setBgPresetName] = useState(data.preferences.bgPresetName);
  const [bgColor, setBgColor] = useState(data.preferences.bgColor);
  const [theme, setTheme] = useState(data.preferences.theme);
  const [accentPresetName, setAccentPresetName] = useState(data.preferences.accentPresetName);
  const [accentColor, setAccentColor] = useState(data.preferences.accentColor);

  const [weeklyGoal, setWeeklyGoal] = useState(data.preferences.weeklyGoal);
  const [dailyFocusTarget, setDailyFocusTarget] = useState(data.preferences.dailyFocusTarget);
  const [weekStartsOn, setWeekStartsOn] = useState<WeekStart>(data.preferences.weekStartsOn);
  const [eveningReviewEnabled, setEveningReviewEnabled] = useState(data.preferences.eveningReviewEnabled);
  const [eveningReviewTime, setEveningReviewTime] = useState(data.preferences.eveningReviewTime);
  const [notificationsEnabled, setNotificationsEnabled] = useState(data.preferences.notificationsEnabled);
  const [desktopIslandEnabled, setDesktopIslandEnabled] = useState(data.preferences.desktopIslandEnabled);
  const [desktopIslandDockTop, setDesktopIslandDockTop] = useState(data.preferences.desktopIslandDockTop);
  const [desktopIslandCollapsedContent, setDesktopIslandCollapsedContent] =
    useState<DesktopIslandCollapsedContent>(data.preferences.desktopIslandCollapsedContent);

  const [islamic, setIslamic] = useState(data.preferences.islamicMode);
  const [city, setCity] = useState<CityPreset>(data.preferences.city);
  const [customLat, setCustomLat] = useState(data.preferences.customLat);
  const [customLng, setCustomLng] = useState(data.preferences.customLng);
  const [customTimezone, setCustomTimezone] = useState(data.preferences.customTimezone);
  const [method, setMethod] = useState<CalculationMethod>(data.preferences.calculationMethod);
  const [asrMethod, setAsrMethod] = useState<AsrMethod>(data.preferences.asrMethod);
  const [gentleReminders, setGentleReminders] = useState(
    data.preferences.ayahEvery !== 'off' || data.preferences.azkarEvery !== 'off'
  );

  const [selectedPacks, setSelectedPacks] = useState<Set<StarterPackDef['id']>>(new Set());

  useEffect(() => {
    if (!setupModalOpen) return;
    const p = latestPrefsRef.current;
    if (finishTimerRef.current) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    setFinishing(false);
    setStep(1);
    setDirection('next');
    setLang(p.language);
    setName(p.userName);
    setBgPresetName(p.bgPresetName);
    setBgColor(p.bgColor);
    setTheme(p.theme);
    setAccentPresetName(p.accentPresetName);
    setAccentColor(p.accentColor);
    setWeeklyGoal(p.weeklyGoal);
    setDailyFocusTarget(p.dailyFocusTarget);
    setWeekStartsOn(p.weekStartsOn);
    setEveningReviewEnabled(p.eveningReviewEnabled);
    setEveningReviewTime(p.eveningReviewTime);
    setNotificationsEnabled(p.notificationsEnabled);
    setDesktopIslandEnabled(p.desktopIslandEnabled);
    setDesktopIslandDockTop(p.desktopIslandDockTop);
    setDesktopIslandCollapsedContent(
      normalizeDesktopIslandCollapsedContent(
        p.desktopIslandCollapsedContent,
        p.islamicMode,
        p.showTasbih
      )
    );
    setIslamic(p.islamicMode);
    setCity(p.city);
    setCustomLat(p.customLat);
    setCustomLng(p.customLng);
    setCustomTimezone(p.customTimezone);
    setMethod(p.calculationMethod);
    setAsrMethod(p.asrMethod);
    setGentleReminders(p.ayahEvery !== 'off' || p.azkarEvery !== 'off');
    setSelectedPacks(new Set());
  }, [setupModalOpen]);

  useEffect(() => {
    if (!setupModalOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    window.requestAnimationFrame(() => dialogRef.current?.focus());
    return () => {
      previouslyFocused?.focus();
    };
  }, [setupModalOpen]);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!setupModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !finishing) skipOnboarding();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setupModalOpen, finishing, skipOnboarding]);

  const previewPrayers = useMemo(() => {
    return calculatePrayerTimes({
      city,
      customLat,
      customLng,
      customTimezone,
      method,
      asrMethod,
    });
  }, [city, customLat, customLng, customTimezone, method, asrMethod]);

  if (!setupModalOpen) return null;

  const isAr = lang === 'ar';
  const trimmedName = name.trim();
  const previewName = trimmedName || (isAr ? 'صديق' : 'Friend');
  const resolvedIslandCollapsedContent = normalizeDesktopIslandCollapsedContent(
    desktopIslandCollapsedContent,
    islamic,
    data.preferences.showTasbih
  );

  const goToStep = (next: SetupStep) => {
    if (next === step || finishing) return;
    setDirection(next > step ? 'next' : 'prev');
    setStep(next);
  };

  const stepLabels: Array<{ id: SetupStep; label: string }> = [
    { id: 1, label: isAr ? 'المظهر' : 'Look' },
    { id: 2, label: isAr ? 'الأهداف' : 'Goals' },
    { id: 3, label: isAr ? 'الصلوات' : 'Prayers' },
    { id: 4, label: isAr ? 'الشريط' : 'Island' },
    { id: 5, label: isAr ? 'البدء' : 'Start' },
  ];

  const availablePacks = STARTER_PACKS.filter((pk) => (pk.islamicOnly ? islamic : true));

  const togglePack = (id: StarterPackDef['id']) => {
    setSelectedPacks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedHabitPresets = availablePacks
    .filter((pk) => selectedPacks.has(pk.id))
    .flatMap((pk) =>
      pk.presetIds
        .map((id) => HABIT_PRESETS.find((p) => p.id === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    );

  const cityLabel =
    city === 'custom'
      ? isAr
        ? `مخصص (${customLat.toFixed(1)}, ${customLng.toFixed(1)})`
        : `Custom (${customLat.toFixed(1)}, ${customLng.toFixed(1)})`
      : isAr
        ? CITY_COORDS[city].labelAr
        : CITY_COORDS[city].shortLabel;

  const activeBgLabel = isAr
    ? bgPresetName === 'Custom'
      ? 'مخصص'
      : BG_PRESETS.find((b) => b.name === bgPresetName)?.nameAr ?? bgPresetName
    : bgPresetName;
  const activeAccentLabel = isAr
    ? ACCENT_PRESETS.find((a) => a.name === accentPresetName)?.nameAr ?? accentPresetName
    : accentPresetName;

  const commitFinish = () => {
    const isFirstOnboarding = !data.onboardingCompleted;
    completeOnboarding({
      language: lang,
      userName: trimmedName,
      bgColor,
      bgPresetName,
      theme,
      accentColor,
      accentPresetName,
      ...(isFirstOnboarding ? { secondaryColorMode: 'auto' as const, secondaryColorUserSet: false } : {}),
      weeklyGoal,
      dailyFocusTarget,
      weekStartsOn,
      eveningReviewEnabled,
      eveningReviewTime,
      notificationsEnabled,
      desktopIslandEnabled,
      desktopIslandDockTop,
      desktopIslandCollapsedContent: resolvedIslandCollapsedContent,
      islamicMode: islamic,
      city,
      customLat,
      customLng,
      customTimezone,
      calculationMethod: method,
      asrMethod,
      ...(islamic && gentleReminders
        ? {
            ayahEvery:
              isFirstOnboarding || data.preferences.ayahEvery === 'off'
                ? '1h'
                : data.preferences.ayahEvery,
            azkarEvery:
              isFirstOnboarding || data.preferences.azkarEvery === 'off'
                ? '1h'
                : data.preferences.azkarEvery,
          }
        : !gentleReminders
          ? { ayahEvery: 'off', azkarEvery: 'off' }
          : {}),
    });

    const generalListId = data.habitLists.find((l) => !l.spiritual)?.id ?? data.habitLists[0]?.id ?? 'general';
    const morningListId = data.habitLists.find((l) => l.id === 'morning')?.id ?? generalListId;
    const islamicListId = data.habitLists.find((l) => l.spiritual)?.id ?? 'islamic';

    for (const pack of availablePacks) {
      if (!selectedPacks.has(pack.id)) continue;
      const items = pack.presetIds
        .map((id) => HABIT_PRESETS.find((p) => p.id === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      if (items.length > 0) {
        const targetListId =
          pack.id === 'islamic' ? islamicListId : pack.id === 'morning' ? morningListId : generalListId;
        addHabitPresets(items, targetListId, { silent: true });
      }
    }
  };

  const handleFinish = () => {
    if (finishing) return;
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      commitFinish();
      return;
    }
    setFinishing(true);
    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null;
      commitFinish();
    }, 680);
  };

  const progressFraction = (step - 1) / 4;
  const weekOptions: Array<{ value: WeekStart; label: string }> = [
    { value: 'saturday', label: isAr ? 'السبت' : 'Saturday' },
    { value: 'sunday', label: isAr ? 'الأحد' : 'Sunday' },
    { value: 'monday', label: isAr ? 'الإثنين' : 'Monday' },
  ];

  const prayerPreviewItems = [
    { key: 'fajr', label: isAr ? 'الفجر' : 'Fajr', time: previewPrayers.fajr, icon: 'mosque' },
    { key: 'sunrise', label: isAr ? 'الشروق' : 'Sunrise', time: previewPrayers.sunrise, icon: 'sunrise' },
    { key: 'dhuhr', label: isAr ? 'الظهر' : 'Dhuhr', time: previewPrayers.dhuhr, icon: 'light_mode' },
    { key: 'asr', label: isAr ? 'العصر' : 'Asr', time: previewPrayers.asr, icon: 'light_mode' },
    { key: 'maghrib', label: isAr ? 'المغرب' : 'Maghrib', time: previewPrayers.maghrib, icon: 'sunset' },
    { key: 'isha', label: isAr ? 'العشاء' : 'Isha', time: previewPrayers.isha, icon: 'mosque' },
  ];

  // Use the same resolved palette for the setup preview and the app theme.
  const resolvedTokens = resolveThemeTokens({ theme, bgColor, accentColor });
  const previewIsLight = theme === 'light';
  const [acR, acG, acB] = hexToRgb(resolvedTokens.primary);
  const previewText = resolvedTokens.onSurface;
  const previewMuted = resolvedTokens.onSurfaceVariant;
  const previewHairline = previewIsLight ? 'rgba(19, 29, 27, 0.11)' : 'rgba(218, 229, 225, 0.11)';
  const previewSurface = previewIsLight ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.035)';
  const previewAccentInk = resolvedTokens.primary;
  const previewBgWash = previewIsLight
    ? `linear-gradient(160deg, rgba(${acR},${acG},${acB},0.13) 0%, ${bgColor} 58%, ${bgColor} 100%)`
    : `radial-gradient(ellipse 95% 65% at 15% 0%, rgba(${acR},${acG},${acB},0.22), transparent 68%), radial-gradient(ellipse 75% 55% at 95% 100%, rgba(${resolvedTokens.goldRgb},0.09), transparent 62%), linear-gradient(168deg, rgba(255,255,255,0.025) 0%, ${bgColor} 48%, ${bgColor} 100%)`;

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const miniNowX = Math.max(18, Math.min(262, (nowMin / 1440) * 280));
  const miniNowY = getMiniCurveY(miniNowX);

  const miniPrayerDots = prayerPreviewItems.map((p) => {
    const mins = parseTimeToMinutes(p.time);
    const x = Math.max(20, Math.min(260, (mins / 1440) * 280));
    return {
      key: p.key,
      x,
      y: getMiniCurveY(x),
      isNext: p.key === previewPrayers.nextPrayer.key,
    };
  });

  const nextPrayerLabel =
    prayerPreviewItems.find((p) => p.key === previewPrayers.nextPrayer.key)?.label ??
    previewPrayers.nextPrayer.label;

  const focusArcPct = Math.min(1, dailyFocusTarget / 180);
  const focusArcCirc = 2 * Math.PI * 30;
  const focusArcDash = focusArcCirc * (1 - Math.max(0.18, focusArcPct));

  // Scope the chosen palette to the modal while app-level theme updates propagate live.
  const isModalDark = resolvedTokens.isDark;
  const modalThemeVars = {
    colorScheme: isModalDark ? 'dark' : 'light',
    '--nz-bg': resolvedTokens.bg,
    '--nz-surface-lowest': resolvedTokens.surfaceLowest,
    '--nz-surface-low': resolvedTokens.surfaceLow,
    '--nz-surface': resolvedTokens.surface,
    '--nz-surface-high': resolvedTokens.surfaceHigh,
    '--nz-surface-highest': resolvedTokens.surfaceHighest,
    '--nz-on-surface': resolvedTokens.onSurface,
    '--nz-on-surface-variant': resolvedTokens.onSurfaceVariant,
    '--nz-outline': resolvedTokens.outline,
    '--nz-outline-variant': resolvedTokens.outlineVariant,
    '--nz-primary': resolvedTokens.primary,
    '--nz-primary-container': resolvedTokens.primaryContainer,
    '--nz-on-primary': resolvedTokens.onPrimary,
    '--nz-on-primary-container': resolvedTokens.onPrimaryContainer,
    '--nz-secondary': resolvedTokens.secondary,
    '--nz-on-secondary': resolvedTokens.onSecondary,
    '--nz-secondary-container': resolvedTokens.secondaryContainer,
    '--nz-on-secondary-container': resolvedTokens.onSecondaryContainer,
    '--nz-gold': resolvedTokens.gold,
    '--nz-on-gold': resolvedTokens.onGold,
    '--nz-gold-rgb': resolvedTokens.goldRgb,
    '--nz-tertiary': resolvedTokens.tertiary,
    '--nz-tertiary-container': resolvedTokens.tertiaryContainer,
    '--nz-accent-rgb': resolvedTokens.accentRgb,
    '--nz-icon-filter': resolvedTokens.iconFilter,
  } as CSSProperties;

  const modal = (
    <div
      className="nz-backdrop-in fixed inset-0 z-[95] flex items-center justify-center bg-black/74 p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !finishing) skipOnboarding();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'إعداد نظملي' : 'Nazmli Setup'}
        dir={isAr ? 'rtl' : 'ltr'}
        style={modalThemeVars}
        className="nz-modal-in relative w-full max-w-[920px] max-h-[92vh] flex flex-col lg:flex-row overflow-hidden rounded-[20px] border border-nz-outline-variant/85 bg-nz-surface-low text-nz-on-surface shadow-[0_32px_84px_rgba(0,0,0,0.62)] transition-colors duration-250 focus:outline-none"
      >
        {/* LIVE REACTIVE SANCTUARY PREVIEW PANEL (Desktop) */}
        <aside
          aria-hidden="true"
          className="hidden lg:flex lg:w-[344px] shrink-0 relative flex-col justify-between overflow-hidden p-6 transition-colors duration-300"
          style={{
            background: previewBgWash,
            borderInlineEnd: `1px solid ${previewHairline}`,
            color: previewText,
          }}
        >
          {/* Delicate Rotating Geometric 8-Point Rosette */}
          <svg
            viewBox="0 0 220 220"
            className="pointer-events-none absolute -top-16 -end-16 w-[240px] h-[240px]"
            style={{ opacity: previewIsLight ? 0.1 : 0.085, color: previewAccentInk }}
          >
            <g fill="none" stroke="currentColor" strokeWidth="1">
              <rect x="48" y="48" width="124" height="124" />
              <rect x="48" y="48" width="124" height="124" transform="rotate(45 110 110)" />
              <circle cx="110" cy="110" r="88" strokeDasharray="3 5" />
              <circle cx="110" cy="110" r="46" />
              <circle cx="110" cy="110" r="14" />
            </g>
          </svg>

          {/* Top Preview Brand + Live Clock */}
          <div className="relative flex flex-col gap-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full transition-colors duration-300"
                  style={{
                    backgroundColor: accentColor,
                    boxShadow: `0 0 12px rgba(${acR},${acG},${acB},0.75)`,
                  }}
                />
                <span
                  className="text-[13px] font-semibold tracking-tight"
                  style={{ fontFamily: isAr ? '"Noto Sans Arabic", sans-serif' : '"Fredoka", sans-serif', fontSize: isAr ? 17 : 13.5 }}
                >
                  {isAr ? 'نظملي' : 'Nazmli'}
                </span>
              </div>
              <span
                className="font-mono text-[11px] tabular-nums"
                style={{ color: previewMuted }}
                dir="ltr"
              >
                {formatClock(isAr)}
              </span>
            </div>

            {/* Live Personalized Greeting */}
            <div className="flex flex-col gap-1">
              <div className="font-label text-[11.5px]" style={{ color: previewAccentInk }}>
                {isAr ? 'معاينة التطبيق' : 'Preview'}
              </div>
              <h3
                className={`${isAr ? 'font-arabic text-[27px] leading-[1.25]' : 'font-display text-[23px] leading-[1.2]'} tracking-tight`}
                style={{ color: previewText, textWrap: 'balance' }}
              >
                {getGreeting(isAr)},
                <br />
                <span>{previewName}</span>
              </h3>
            </div>

            {/* Centerpiece Live Arc (Islamic Mode) OR Focus Horizon Ring */}
            <div
              className="rounded-[14px] p-3.5 transition-colors duration-300"
              style={{
                backgroundColor: previewSurface,
                border: `1px solid ${previewHairline}`,
              }}
            >
              {islamic ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-label text-[11px] font-medium" style={{ color: previewMuted }}>
                      {isAr ? 'مواقيت الصلاة' : 'Daylight & prayers'}
                    </span>
                    <span
                      className="font-mono text-[11px] font-semibold tabular-nums"
                      style={{ color: resolvedTokens.gold }}
                    >
                      {nextPrayerLabel} · {previewPrayers.nextPrayer.time}
                    </span>
                  </div>

                  <svg viewBox="0 0 280 90" className="w-full h-[84px] overflow-visible" direction="ltr">
                    <defs>
                      <linearGradient id="setupSkyGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={previewIsLight ? '#94a3b8' : '#1b2847'} stopOpacity={previewIsLight ? 0.25 : 0.72} />
                        <stop offset="22%" stopColor="#f59e0b" stopOpacity={previewIsLight ? 0.42 : 0.62} />
                        <stop offset="50%" stopColor="#38bdf8" stopOpacity={previewIsLight ? 0.45 : 0.68} />
                        <stop offset="78%" stopColor="#fb7185" stopOpacity={previewIsLight ? 0.4 : 0.56} />
                        <stop offset="100%" stopColor={previewIsLight ? '#94a3b8' : '#1b2847'} stopOpacity={previewIsLight ? 0.25 : 0.72} />
                      </linearGradient>
                      <linearGradient id="setupStrokeGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={previewIsLight ? '#64748b' : '#4f6294'} />
                        <stop offset="24%" stopColor="#fbbf24" />
                        <stop offset="50%" stopColor="#7dd3fc" />
                        <stop offset="78%" stopColor="#fb923c" />
                        <stop offset="100%" stopColor={previewIsLight ? '#64748b' : '#4f6294'} />
                      </linearGradient>
                      <linearGradient id="setupFadeMask" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="white" stopOpacity="1" />
                        <stop offset="92%" stopColor="white" stopOpacity="0.06" />
                      </linearGradient>
                      <mask id="setupSkyMask">
                        <rect x="0" y="0" width="280" height="90" fill="url(#setupFadeMask)" />
                      </mask>
                    </defs>

                    <path d={MINI_CURVE_FILL} fill="url(#setupSkyGrad)" mask="url(#setupSkyMask)" />
                    <path d={MINI_CURVE_LINE} fill="none" stroke="url(#setupStrokeGrad)" strokeWidth="2" strokeLinecap="round" />

                    {miniPrayerDots.map((dot) => (
                      <circle
                        key={dot.key}
                        cx={dot.x}
                        cy={dot.y}
                        r={dot.isNext ? 3.2 : 2.1}
                        fill={dot.isNext ? '#f5b85c' : previewIsLight ? '#ffffff' : '#dbeafe'}
                        stroke={dot.isNext ? '#fff3cf' : 'rgba(15,23,42,0.28)'}
                        strokeWidth={dot.isNext ? 1.2 : 0.75}
                      />
                    ))}

                    <line
                      x1={miniNowX}
                      y1={miniNowY}
                      x2={miniNowX}
                      y2={84}
                      stroke={accentColor}
                      strokeOpacity="0.45"
                      strokeWidth="1"
                      strokeDasharray="2 3"
                    />
                    <circle cx={miniNowX} cy={miniNowY} r="7" fill={accentColor} fillOpacity="0.22" />
                    <circle cx={miniNowX} cy={miniNowY} r="3.6" fill={accentColor} stroke={previewIsLight ? '#ffffff' : '#081210'} strokeWidth="1.2" />
                  </svg>

                  <div
                    className="flex items-center justify-between pt-2 font-mono text-[10.5px] tabular-nums"
                    style={{ borderTop: `1px solid ${previewHairline}`, color: previewMuted }}
                  >
                    <span>{cityLabel}</span>
                    <span>
                      {isAr
                        ? gentleReminders ? 'أذكار كل ساعة' : 'معطّل'
                        : gentleReminders ? 'Hourly reminders' : 'Off'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3.5 py-1.5">
                  <div className="relative w-[72px] h-[72px] shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                      <circle cx="36" cy="36" r="30" fill="none" stroke={previewHairline} strokeWidth="5" />
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        fill="none"
                        stroke={accentColor}
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={focusArcCirc}
                        strokeDashoffset={focusArcDash}
                        style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.22, 1, 0.36, 1), stroke 250ms ease' }}
                      />
                    </svg>
                    <span className="absolute font-mono text-[13px] font-bold tabular-nums" style={{ color: previewText }}>
                      {dailyFocusTarget}
                    </span>
                  </div>
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <span className="font-label text-[12.5px] font-semibold" style={{ color: previewText }}>
                      {isAr ? 'هدف التركيز اليومي' : 'Daily focus target'}
                    </span>
                    <span className="font-body text-[11.5px]" style={{ color: previewMuted }}>
                      {isAr ? `${dailyFocusTarget} دقيقة تركيز · ${weeklyGoal} مهام أسبوعياً` : `${dailyFocusTarget} min focus · ${weeklyGoal} weekly tasks`}
                    </span>
                    <span className="font-mono text-[10.5px] mt-0.5" style={{ color: previewAccentInk }}>
                      {eveningReviewEnabled
                        ? isAr ? `مراجعة ${eveningReviewTime}` : `Review at ${eveningReviewTime}`
                        : isAr ? 'بدون مراجعة مسائية' : 'No evening prompt'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Live Starter Habits Preview List */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-[11px] font-medium" style={{ color: previewMuted }}>
                  {isAr ? 'عادات البداية' : 'Starter habits'}
                </span>
                <span className="font-mono text-[10.5px] tabular-nums" style={{ color: previewAccentInk }}>
                  {selectedHabitPresets.length}
                </span>
              </div>

              {selectedHabitPresets.length > 0 ? (
                <div className="flex flex-col">
                  {selectedHabitPresets.slice(0, 4).map((habit, idx) => (
                    <div
                      key={habit.id}
                      className="flex items-center gap-2 py-1.5"
                      style={{ borderTop: idx === 0 ? 'none' : `1px solid ${previewHairline}` }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `rgba(${acR},${acG},${acB},0.2)`, color: previewAccentInk }}
                      >
                        <Icon name="check" size={9} strokeWidth={3} />
                      </span>
                      <span className="font-body text-[12px] truncate" style={{ color: previewText }}>
                        {isAr ? habit.nameAr : habit.name}
                      </span>
                    </div>
                  ))}
                  {selectedHabitPresets.length > 4 && (
                    <span className="font-mono text-[10.5px] pt-1" style={{ color: previewMuted }}>
                      +{selectedHabitPresets.length - 4} {isAr ? 'عادات أخرى' : 'more habits'}
                    </span>
                  )}
                </div>
              ) : (
                <p
                  className="font-body text-[12px] leading-relaxed"
                  style={{ color: previewMuted }}
                >
                  {isAr
                    ? 'لا توجد عادات بعد. يمكنك إضافة حزم جاهزة في الخطوة الأخيرة.'
                    : 'No habits added yet. Add starter packs on the last step.'}
                </p>
              )}
            </div>
          </div>

          {/* Quiet Unboxed Footer Metadata */}
          <div
            className="relative pt-4 mt-6 flex items-center gap-2 font-mono text-[10.5px] tabular-nums flex-wrap"
            style={{ borderTop: `1px solid ${previewHairline}`, color: previewMuted }}
          >
            <span>{activeBgLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{activeAccentLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{dailyFocusTarget}{isAr ? 'د' : 'm'}</span>
          </div>
        </aside>

        {/* RIGHT/END: EFFORTLESS 4-STEP SETUP FLOW */}
        <div
          className="relative flex-1 min-w-0 flex flex-col max-h-[92vh] bg-nz-surface-low transition-colors duration-250"
          style={{
            backgroundImage: isModalDark
              ? `radial-gradient(ellipse 60% 52% at 50% 0%, rgba(${acR}, ${acG}, ${acB}, 0.14) 0%, rgba(${acR}, ${acG}, ${acB}, 0.045) 48%, transparent 78%)`
              : `radial-gradient(ellipse 60% 52% at 50% 0%, rgba(${acR}, ${acG}, ${acB}, 0.11) 0%, rgba(${acR}, ${acG}, ${acB}, 0.035) 48%, transparent 78%)`,
          }}
        >
          {/* Clean Top Bar (No static pill clutter) */}
          <div className="relative px-6 pt-5 pb-3.5 border-b border-nz-outline-variant/65 flex flex-col gap-3.5 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/assets/nazmli-icon.png"
                  alt=""
                  aria-hidden="true"
                  className="nz-brand-icon w-[26px] h-[26px] object-contain shrink-0 select-none"
                />
                {isAr ? (
                  <span role="img" aria-label="نظملي" className="nz-wordmark-ar h-[24px] shrink-0 select-none" />
                ) : (
                  <span role="img" aria-label="Nazmli" className="nz-wordmark-en h-[17px] translate-y-[0.5px] shrink-0 select-none" />
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={finishing}
                  onClick={skipOnboarding}
                  className="nz-btn-ghost font-label text-[12px] text-nz-on-surface-variant px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] whitespace-nowrap"
                >
                  {isAr ? 'تخطي الإعداد' : 'Skip setup'}
                </button>
                <button
                  type="button"
                  disabled={finishing}
                  onClick={skipOnboarding}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="nz-icon-btn nz-icon-spin w-8 h-8 rounded-[var(--nz-radius)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            </div>

            {/* Interactive 5-Step Hairline Rail */}
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-5 gap-0.5">
                {stepLabels.map((s) => {
                  const active = step === s.id;
                  const done = step > s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goToStep(s.id)}
                      className={`nz-link-pill flex items-center justify-center gap-1 py-1 px-0.5 font-label text-[10.5px] whitespace-nowrap ${
                        active
                          ? 'text-nz-primary font-semibold'
                          : done
                            ? 'text-nz-on-surface hover:text-nz-primary'
                            : 'text-nz-on-surface-variant/75 hover:text-nz-on-surface'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-4 h-4 rounded-full font-mono text-[9.5px] tabular-nums transition-colors ${
                          active
                            ? 'bg-nz-primary text-nz-on-primary font-semibold'
                            : done
                              ? 'bg-nz-primary/20 text-nz-primary'
                              : 'bg-nz-surface-high text-nz-on-surface-variant'
                        }`}
                      >
                        {done ? <Icon name="check" size={9.5} strokeWidth={3} /> : s.id}
                      </span>
                      <span className="truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="w-full h-[2px] rounded-full bg-nz-outline-variant/35 overflow-hidden">
                <div
                  className="h-full w-full rounded-full bg-nz-primary origin-left rtl:origin-right transition-transform duration-300 ease-out"
                  style={{ transform: `scaleX(${Math.max(0.08, progressFraction)})` }}
                />
              </div>
            </div>
          </div>

          {/* Step Body */}
          <div className="relative flex-1 overflow-y-auto px-6 py-5">
            {finishing ? (
              <div className="min-h-[300px] flex flex-col items-center justify-center text-center gap-4 py-8">
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="nz-setup-celebrate-ring absolute inset-0 rounded-full border-2"
                    style={{ borderColor: accentColor }}
                  />
                  <span
                    className="nz-setup-celebrate-in w-14 h-14 rounded-full flex items-center justify-center shadow-lg"
                    style={{
                      backgroundColor: resolvedTokens.primary,
                      color: resolvedTokens.onPrimary,
                      boxShadow: `0 0 32px -4px rgba(${acR}, ${acG}, ${acB}, 0.65)`,
                    }}
                  >
                    <Icon name="check" size={26} strokeWidth={2.8} className="nz-check-pop" />
                  </span>
                </div>
                <div className="nz-setup-celebrate-in flex flex-col gap-1">
                  <h2 className={`${isAr ? 'font-arabic text-[28px]' : 'font-display text-[24px]'} text-nz-on-surface`}>
                    {trimmedName
                      ? isAr
                        ? `أهلاً بك يا ${trimmedName}`
                        : `Welcome home, ${trimmedName}`
                      : isAr
                        ? 'أهلاً بك في نظملي'
                        : 'Welcome to Nazmli'}
                  </h2>
                  <p className="font-body text-[13px] text-nz-on-surface-variant">
                    {isAr ? 'كل شيء جاهز للبدء.' : 'Ready to start.'}
                  </p>
                </div>
              </div>
            ) : (
              <div
                key={step}
                className={direction === 'next' ? 'nz-setup-step-next' : 'nz-setup-step-prev'}
              >
                {step === 1 && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h2 className={`${isAr ? 'font-arabic text-[27px] leading-[1.25]' : 'font-display text-[22px]'} text-nz-on-surface`}>
                        {isAr ? 'تخصيص المظهر' : 'Customize'}
                      </h2>
                      <p className="font-body text-[13px] text-nz-on-surface-variant mt-1">
                        {isAr
                          ? 'اختر لغتك واسمك وألوان المظهر.'
                          : 'Choose your language, name, and theme colors.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        aria-pressed={lang === 'en'}
                        onClick={() => setLang('en')}
                        className={`nz-choice-btn p-3 rounded-[var(--nz-radius-md)] border text-start flex items-center justify-between ${
                          lang === 'en'
                            ? 'bg-nz-primary/12 border-nz-primary text-nz-on-surface shadow-[0_0_16px_-6px_rgba(var(--nz-accent-rgb),0.4)]'
                            : 'bg-nz-surface/65 border-nz-outline-variant/65 text-nz-on-surface-variant'
                        }`}
                      >
                        <div>
                          <div className="font-label text-[13.5px] font-semibold">English</div>
                          <div className="font-body text-[11px] opacity-80">Left-to-right</div>
                        </div>
                        {lang === 'en' && <Icon name="check_circle" size={16} className="text-nz-primary shrink-0" />}
                      </button>
                      <button
                        type="button"
                        aria-pressed={lang === 'ar'}
                        onClick={() => setLang('ar')}
                        className={`nz-choice-btn p-3 rounded-[var(--nz-radius-md)] border text-start flex items-center justify-between ${
                          lang === 'ar'
                            ? 'bg-nz-primary/12 border-nz-primary text-nz-on-surface shadow-[0_0_16px_-6px_rgba(var(--nz-accent-rgb),0.4)]'
                            : 'bg-nz-surface/65 border-nz-outline-variant/65 text-nz-on-surface-variant'
                        }`}
                      >
                        <div>
                          <div className="font-arabic text-[18px] leading-tight font-bold">العربية</div>
                          <div className="font-body text-[11px] opacity-80">من اليمين لليسار</div>
                        </div>
                        {lang === 'ar' && <Icon name="check_circle" size={16} className="text-nz-primary shrink-0" />}
                      </button>
                    </div>

                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-[12px] text-nz-on-surface-variant">
                        {isAr ? 'بماذا نناديك؟' : 'What should we call you?'}
                      </span>
                      <input
                        type="text"
                        maxLength={24}
                        value={name}
                        placeholder={isAr ? 'اسمك…' : 'Your name…'}
                        onChange={(e) => setName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            goToStep(2);
                          }
                        }}
                        className="nz-input-field px-3.5 py-2.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant/85 font-body text-[14px] text-nz-on-surface placeholder:text-nz-outline"
                      />
                    </label>

                    {/* Clean Hairline-Separated Palette Picker (No nested card box!) */}
                    <div className="pt-4 border-t border-nz-outline-variant/60 flex flex-col gap-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-[12px] font-semibold text-nz-on-surface">
                          {isAr ? 'المظهر والألوان' : 'Theme & colors'}
                        </span>
                        <span className="font-mono text-[11px] text-nz-on-surface-variant">
                          {activeBgLabel} · {activeAccentLabel}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-2">
                          <span className="font-label text-[11px] text-nz-on-surface-variant">
                            {isAr ? 'الخلفية' : 'Background'}
                          </span>
                          <div className="flex flex-wrap items-center gap-2.5">
                            {BG_PRESETS.map((preset) => {
                              const selected = resolvedTokens.bg.toLowerCase() === preset.hex.toLowerCase();
                              return (
                                <button
                                  key={preset.name}
                                  type="button"
                                  title={isAr ? preset.nameAr : preset.name}
                                  aria-label={isAr ? preset.nameAr : preset.name}
                                  onClick={() => {
                                    setBgColor(preset.hex);
                                    setBgPresetName(preset.name);
                                    setTheme(preset.mode);
                                    updatePreferences({
                                      bgColor: preset.hex,
                                      bgPresetName: preset.name,
                                      theme: preset.mode,
                                    });
                                  }}
                                  className={`nz-swatch-btn w-8 h-8 rounded-full flex items-center justify-center ${
                                    selected
                                      ? 'ring-2 ring-nz-primary ring-offset-2 ring-offset-nz-surface-low'
                                      : 'border border-nz-outline-variant/85'
                                  }`}
                                  style={{ backgroundColor: preset.hex, color: pickReadableInkOnColor(preset.hex) }}
                                >
                                  {selected && (
                                    <Icon
                                      name="check"
                                      size={13}
                                      strokeWidth={2.8}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          <span className="font-label text-[11px] text-nz-on-surface-variant">
                            {isAr ? 'اللون المميز' : 'Accent'}
                          </span>
                          <div className="flex flex-wrap items-center gap-2.5">
                            {ACCENT_PRESETS.map((preset) => {
                              const selected = resolvedTokens.primaryContainer.toLowerCase() === preset.hex.toLowerCase();
                              return (
                                <button
                                  key={preset.name}
                                  type="button"
                                  title={isAr ? preset.nameAr : preset.name}
                                  aria-label={isAr ? preset.nameAr : preset.name}
                                  onClick={() => {
                                    setAccentColor(preset.hex);
                                    setAccentPresetName(preset.name);
                                    updatePreferences({
                                      accentColor: preset.hex,
                                      accentPresetName: preset.name,
                                    });
                                  }}
                                  className={`nz-swatch-btn w-8 h-8 rounded-full flex items-center justify-center ${
                                    selected
                                      ? 'ring-2 ring-nz-on-surface ring-offset-2 ring-offset-nz-surface-low'
                                      : 'border border-nz-outline-variant/70'
                                  }`}
                                  style={{ backgroundColor: preset.hex, color: pickReadableInkOnColor(preset.hex) }}
                                >
                                  {selected && <Icon name="check" size={13} strokeWidth={2.8} />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h2 className={`${isAr ? 'font-arabic text-[27px] leading-[1.25]' : 'font-display text-[22px]'} text-nz-on-surface`}>
                        {isAr ? 'أهدافك اليومية' : 'Set your goals'}
                      </h2>
                      <p className="font-body text-[13px] text-nz-on-surface-variant mt-1">
                        {isAr
                          ? 'اختر هدفاً جاهزاً أو عدّل الأرقام.'
                          : 'Choose a preset or set your own targets.'}
                      </p>
                    </div>

                    {/* 1-Click Pace Presets */}
                    <div className="grid grid-cols-3 gap-2">
                      {PACE_PRESETS.map((p) => {
                        const active = dailyFocusTarget === p.daily && weeklyGoal === p.weekly;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setDailyFocusTarget(p.daily);
                              setWeeklyGoal(p.weekly);
                            }}
                            className={`nz-choice-btn rounded-[var(--nz-radius)] border px-2.5 py-2 text-center ${
                              active
                                ? 'bg-nz-primary/12 border-nz-primary text-nz-primary'
                                : 'bg-nz-surface/60 border-nz-outline-variant/60 text-nz-on-surface-variant'
                            }`}
                          >
                            <div className="font-label text-[12.5px] font-semibold">
                              {isAr ? p.labelAr : p.labelEn}
                            </div>
                            <div className="font-mono text-[10.5px] opacity-80 tabular-nums">
                              {p.daily}{isAr ? 'د' : 'm'} · {p.weekly} {isAr ? 'مهام' : 'tasks'}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-label text-[11.5px] text-nz-on-surface-variant">
                          {isAr ? 'الهدف الأسبوعي (مهام)' : 'Weekly goal (tasks)'}
                        </span>
                        <NumberStepper
                          min={1}
                          max={200}
                          step={1}
                          value={weeklyGoal}
                          onChange={setWeeklyGoal}
                          ariaLabel={isAr ? 'الهدف الأسبوعي' : 'Weekly goal'}
                          className="w-full"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <span className="font-label text-[11.5px] text-nz-on-surface-variant">
                          {isAr ? 'هدف التركيز اليومي (د)' : 'Daily focus target (min)'}
                        </span>
                        <NumberStepper
                          min={15}
                          max={600}
                          step={15}
                          value={dailyFocusTarget}
                          onChange={setDailyFocusTarget}
                          ariaLabel={isAr ? 'هدف التركيز اليومي' : 'Daily focus target'}
                          className="w-full"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="font-label text-[11.5px] text-nz-on-surface-variant">
                        {isAr ? 'بداية الأسبوع' : 'Week starts on'}
                      </span>
                      <div
                        role="radiogroup"
                        aria-label={isAr ? 'بداية الأسبوع' : 'Week starts on'}
                        className="nz-seg-group grid-cols-3 bg-nz-surface-lowest border border-nz-outline-variant/75"
                      >
                        <span
                          aria-hidden="true"
                          className={`nz-seg-thumb w-[calc((100%-4px)/3)] ${
                            weekStartsOn === 'saturday'
                              ? 'translate-x-0'
                              : weekStartsOn === 'sunday'
                                ? 'translate-x-full rtl:-translate-x-full'
                                : 'translate-x-[200%] rtl:-translate-x-[200%]'
                          }`}
                        />
                        {weekOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={weekStartsOn === opt.value}
                            aria-pressed={weekStartsOn === opt.value}
                            onClick={() => setWeekStartsOn(opt.value)}
                            className={`nz-seg-btn rounded-[var(--nz-radius-sm)] py-2 font-label text-[12.5px] font-medium whitespace-nowrap ${
                              weekStartsOn === opt.value
                                ? 'text-nz-primary font-semibold'
                                : 'text-nz-on-surface-variant'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col border-t border-nz-outline-variant/60">
                      <div className="py-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-nz-outline-variant/45">
                        <div className="min-w-0">
                          <div className="font-label text-[13px] font-medium text-nz-on-surface">
                            {isAr ? 'تذكير المراجعة المسائية' : 'Evening review prompt'}
                          </div>
                          <div className="font-body text-[11.5px] text-nz-on-surface-variant">
                            {isAr ? 'راجع المهام المكتملة والمفتوحة كل مساء.' : 'Review completed and open tasks each evening.'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {eveningReviewEnabled && (
                            <TimePickerField
                              ariaLabel={isAr ? 'وقت المراجعة المسائية' : 'Evening review time'}
                              value={eveningReviewTime}
                              onChange={setEveningReviewTime}
                              isAr={isAr}
                              dir={isAr ? 'rtl' : 'ltr'}
                              modalStyle={modalThemeVars}
                              className="px-2.5 py-1 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant/80 font-mono text-[11.5px] text-nz-on-surface"
                            />
                          )}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={eveningReviewEnabled}
                            onClick={() => setEveningReviewEnabled((v) => !v)}
                            className="inline-flex items-center"
                          >
                            <span data-checked={eveningReviewEnabled} className="nz-switch-track nz-switch-track-md w-9 h-5">
                              <span className="nz-switch-knob w-4 h-4" />
                            </span>
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={notificationsEnabled}
                        onClick={() => setNotificationsEnabled((v) => !v)}
                        className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-3 text-start"
                      >
                        <div className="min-w-0">
                          <div className="font-label text-[13px] font-medium text-nz-on-surface">
                            {isAr ? 'التنبيهات العائمة داخل التطبيق' : 'Floating reminders'}
                          </div>
                          <div className="font-body text-[11.5px] text-nz-on-surface-variant">
                            {isAr ? 'تنبيهات داخل التطبيق للمهام والصلوات' : 'In-app alerts for tasks and prayers'}
                          </div>
                        </div>
                        <span data-checked={notificationsEnabled} className="nz-switch-track nz-switch-track-md w-9 h-5 shrink-0">
                          <span className="nz-switch-knob w-4 h-4" />
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h2 className={`${isAr ? 'font-arabic text-[27px] leading-[1.25]' : 'font-display text-[22px]'} text-nz-on-surface`}>
                        {isAr ? 'مواقيت الصلاة والأذكار' : 'Prayer times & reminders'}
                      </h2>
                      <p className="font-body text-[13px] text-nz-on-surface-variant mt-1">
                        {isAr
                          ? 'فعّل مواقيت الصلاة والتسبيح وتذكيرات الآيات والأذكار.'
                          : 'Enable prayer times, Tasbih, and ayah/azkar reminders.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={islamic}
                      onClick={() => {
                        const next = !islamic;
                        setIslamic(next);
                        if (!next && (desktopIslandCollapsedContent === 'next-prayer' || desktopIslandCollapsedContent === 'tasbih')) {
                          setDesktopIslandCollapsedContent('up-next');
                          updatePreferences({ desktopIslandCollapsedContent: 'up-next' });
                        }
                      }}
                      className={`nz-glow-chip rounded-[var(--nz-radius-md)] border px-3.5 py-3 flex items-center justify-between gap-3 text-start ${
                        islamic
                          ? 'bg-nz-primary/[0.08] border-nz-primary/45'
                          : 'bg-nz-surface/65 border-nz-outline-variant/65 hover:border-nz-primary/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-[var(--nz-radius)] flex items-center justify-center shrink-0 transition-colors ${
                            islamic ? 'bg-nz-primary/15 text-nz-primary' : 'bg-nz-surface-high text-nz-on-surface-variant'
                          }`}
                        >
                          <Icon name="mosque" size={17} />
                        </span>
                        <div className="min-w-0">
                          <div className="font-label text-[13.5px] font-semibold text-nz-on-surface">
                            {isAr ? 'تفعيل الوضع الإسلامي' : 'Islamic Mode'}
                          </div>
                          <div className="font-body text-[11.5px] text-nz-on-surface-variant">
                            {isAr ? 'مواقيت الصلاة، التسبيح، الآيات والأذكار' : 'Prayer arc, Tasbih counter, Ayah & Azkar'}
                          </div>
                        </div>
                      </div>
                      <span data-checked={islamic} className="nz-switch-track nz-switch-track-md w-9 h-5 shrink-0">
                        <span className="nz-switch-knob w-4 h-4" />
                      </span>
                    </button>

                    {islamic ? (
                      <div className="flex flex-col gap-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="flex flex-col gap-1">
                            <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'المدينة' : 'City'}</span>
                            <CustomSelect<CityPreset>
                              value={city}
                              onChange={setCity}
                              ariaLabel={isAr ? 'المدينة' : 'City'}
                              dir={isAr ? 'rtl' : 'ltr'}
                              menuStyle={modalThemeVars}
                              searchable
                              searchPlaceholder={isAr ? 'ابحث عن مدينة…' : 'Search city…'}
                              className="w-full"
                              options={[
                                ...Object.entries(CITY_COORDS).map(([k, v]) => ({
                                  value: k as CityPreset,
                                  label: isAr ? v.labelAr : v.label,
                                  icon: 'location',
                                })),
                                {
                                  value: 'custom' as CityPreset,
                                  label: isAr ? 'إحداثيات مخصصة' : 'Custom coordinates',
                                  icon: 'tune',
                                },
                              ]}
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="font-label text-[11.5px] text-nz-on-surface-variant">
                              {isAr ? 'طريقة الحساب' : 'Calculation method'}
                            </span>
                            <CustomSelect<CalculationMethod>
                              value={method}
                              onChange={setMethod}
                              ariaLabel={isAr ? 'طريقة الحساب' : 'Calculation method'}
                              dir={isAr ? 'rtl' : 'ltr'}
                              menuStyle={modalThemeVars}
                              className="w-full"
                              options={METHOD_OPTIONS.map((m) => ({
                                value: m.value,
                                label: isAr ? m.ar : m.en,
                              }))}
                            />
                          </div>
                        </div>

                        {city === 'custom' && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="flex flex-col gap-1">
                              <span className="font-label text-[11px] text-nz-on-surface-variant">
                                {isAr ? 'خط العرض' : 'Latitude'}
                              </span>
                              <NumberStepper
                                size="sm"
                                min={-90}
                                max={90}
                                step={0.5}
                                allowDecimal
                                allowNegative
                                value={customLat}
                                onChange={setCustomLat}
                                ariaLabel={isAr ? 'خط العرض' : 'Latitude'}
                                className="w-full"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="font-label text-[11px] text-nz-on-surface-variant">
                                {isAr ? 'خط الطول' : 'Longitude'}
                              </span>
                              <NumberStepper
                                size="sm"
                                min={-180}
                                max={180}
                                step={0.5}
                                allowDecimal
                                allowNegative
                                value={customLng}
                                onChange={setCustomLng}
                                ariaLabel={isAr ? 'خط الطول' : 'Longitude'}
                                className="w-full"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="font-label text-[11px] text-nz-on-surface-variant">
                                {isAr ? 'فرق التوقيت (UTC)' : 'UTC offset (hrs)'}
                              </span>
                              <NumberStepper
                                size="sm"
                                min={-12}
                                max={14}
                                step={0.5}
                                allowDecimal
                                allowNegative
                                value={customTimezone}
                                onChange={setCustomTimezone}
                                ariaLabel={isAr ? 'فرق التوقيت' : 'UTC offset'}
                                className="w-full"
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <span className="font-label text-[11.5px] text-nz-on-surface-variant">
                            {isAr ? 'مذهب صلاة العصر' : 'Asr calculation'}
                          </span>
                          <div className="nz-seg-group grid-cols-2 bg-nz-surface-lowest border border-nz-outline-variant/75 min-w-[200px]">
                            <span
                              aria-hidden="true"
                              className={`nz-seg-thumb w-[calc((100%-4px)/2)] ${
                                asrMethod === 'hanafi' ? 'translate-x-full rtl:-translate-x-full' : 'translate-x-0'
                              }`}
                            />
                            <button
                              type="button"
                              aria-pressed={asrMethod === 'shafi'}
                              onClick={() => setAsrMethod('shafi')}
                              className={`nz-seg-btn rounded-[var(--nz-radius-sm)] px-3 py-1 font-label text-[11.5px] ${
                                asrMethod === 'shafi' ? 'text-nz-primary font-semibold' : 'text-nz-on-surface-variant'
                              }`}
                            >
                              {isAr ? 'الجمهور' : 'Standard'}
                            </button>
                            <button
                              type="button"
                              aria-pressed={asrMethod === 'hanafi'}
                              onClick={() => setAsrMethod('hanafi')}
                              className={`nz-seg-btn rounded-[var(--nz-radius-sm)] px-3 py-1 font-label text-[11.5px] ${
                                asrMethod === 'hanafi' ? 'text-nz-primary font-semibold' : 'text-nz-on-surface-variant'
                              }`}
                            >
                              {isAr ? 'الحنفي' : 'Hanafi'}
                            </button>
                          </div>
                        </div>

                        {/* Clean Prayer Times Preview Strip (Hairline grid, no box soup) */}
                        <div className="pt-3 border-t border-nz-outline-variant/60 flex flex-col gap-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-label text-[11.5px] font-semibold text-nz-on-surface">
                              {isAr ? 'مواقيت اليوم' : "Today's times"}
                            </span>
                            <span className="font-mono text-[11px] text-nz-on-surface-variant">{cityLabel}</span>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                            {prayerPreviewItems.map((item) => {
                              const isNext = item.key === previewPrayers.nextPrayer.key;
                              return (
                                <div
                                  key={item.key}
                                  className={`rounded-[var(--nz-radius)] border px-1.5 py-2 text-center flex flex-col items-center gap-0.5 transition-colors ${
                                    isNext
                                      ? 'bg-gold/12 border-gold/55 text-gold'
                                      : 'bg-nz-surface/65 border-nz-outline-variant/55 text-nz-on-surface'
                                  }`}
                                >
                                  <Icon name={item.icon} size={12} className="opacity-75 mb-0.5" />
                                  <div className="font-label text-[10px] opacity-85 truncate max-w-full">{item.label}</div>
                                  <div className="font-mono text-[11.5px] font-semibold tabular-nums">{item.time}</div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={gentleReminders}
                          onClick={() => setGentleReminders((v) => !v)}
                          className="nz-switch-row pt-3 pb-2 px-2 -mx-2 rounded-[var(--nz-radius)] border-t border-nz-outline-variant/45 flex items-center justify-between gap-3 text-start"
                        >
                          <div className="min-w-0">
                            <div className="font-label text-[12.5px] font-medium text-nz-on-surface">
                              {isAr ? 'تذكيرات الآيات والأذكار' : 'Ayah & Azkar reminders'}
                            </div>
                            <div className="font-body text-[11.5px] text-nz-on-surface-variant">
                              {isAr ? 'كل ساعة. يمكنك التعديل لاحقاً في التفضيلات.' : 'Every hour. Change anytime in Preferences.'}
                            </div>
                          </div>
                          <span data-checked={gentleReminders} className="nz-switch-track nz-switch-track-md w-9 h-5 shrink-0">
                            <span className="nz-switch-knob w-4 h-4" />
                          </span>
                        </button>
                      </div>
                    ) : (
                      <div className="py-6 border-t border-nz-outline-variant/40 text-center">
                        <p className="font-body text-[13px] text-nz-on-surface-variant max-w-[38ch] mx-auto">
                          {isAr
                            ? 'ستبقى ميزات الصلاة والأذكار مخفية. يمكنك تفعيلها لاحقاً بنقرة واحدة من القائمة الجانبية.'
                            : 'Prayer cards, Tasbih, and reminders stay hidden. You can enable Islamic Mode anytime from the sidebar.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {step === 4 && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h2 className={`${isAr ? 'font-arabic text-[27px] leading-[1.25]' : 'font-display text-[22px]'} text-nz-on-surface`}>
                        {isAr ? 'إعداد الشريط العائم' : 'Set up your Desktop Island'}
                      </h2>
                      <p className="font-body text-[13px] text-nz-on-surface-variant mt-1">
                        {isAr
                          ? 'اختر موضعه وما يظهر عليه عند التصغير.'
                          : 'Choose where it sits and what it shows when collapsed.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={desktopIslandEnabled}
                      data-checked={desktopIslandEnabled}
                      aria-label={isAr ? 'تفعيل الشريط العائم' : 'Enable Desktop Island'}
                      onClick={() => {
                        const next = !desktopIslandEnabled;
                        setDesktopIslandEnabled(next);
                        updatePreferences({ desktopIslandEnabled: next });
                      }}
                      className="nz-switch-row rounded-[var(--nz-radius-md)] border border-nz-outline-variant/65 bg-nz-surface/50 px-3.5 py-3 flex items-center justify-between gap-3 text-start"
                    >
                      <span className="flex flex-col gap-0.5">
                        <span className="font-label text-[13px] font-semibold text-nz-on-surface">
                          {isAr ? 'تفعيل الشريط العائم' : 'Show the island now'}
                        </span>
                        <span className="font-body text-[11.5px] text-nz-on-surface-variant">
                          {isAr ? 'إظهار الشريط العائم أثناء العمل.' : 'Show the floating panel in your workspace.'}
                        </span>
                      </span>
                      <span data-checked={desktopIslandEnabled} className="nz-switch-track nz-switch-track-md w-9 h-5 shrink-0">
                        <span className="nz-switch-knob w-4 h-4" />
                      </span>
                    </button>

                    {desktopIslandEnabled && (
                      <>
                    <div className="flex flex-col gap-2">
                      <div>
                        <span className="font-label text-[12px] font-semibold text-nz-on-surface">
                          {isAr ? 'موضع الشريط' : 'Island position'}
                        </span>
                        <p className="font-body text-[11.5px] text-nz-on-surface-variant mt-0.5">
                          {isAr ? 'اختر إن كان عائماً أو مثبتاً أعلى الشاشة.' : 'Pick floating or top-edge docking.'}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label={isAr ? 'موضع الشريط' : 'Island position'}>
                        {([
                          {
                            dockTop: false,
                            label: isAr ? 'عائم' : 'Floating',
                            description: isAr ? 'يظهر قرب الأعلى' : 'Floats near the top',
                          },
                          {
                            dockTop: true,
                            label: isAr ? 'مثبت أعلى الشاشة' : 'Docked to top',
                            description: isAr ? 'ملتصق بحافة الشاشة' : 'Sits flush at the top edge',
                          },
                        ] as const).map((option) => {
                          const selected = desktopIslandDockTop === option.dockTop;
                          return (
                            <button
                              key={String(option.dockTop)}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => {
                                setDesktopIslandDockTop(option.dockTop);
                                updatePreferences({ desktopIslandDockTop: option.dockTop });
                              }}
                              className={`flex flex-col gap-2 rounded-[var(--nz-radius-md)] border p-2.5 text-start transition-colors ${
                                selected ? 'border-nz-primary/60 bg-nz-primary/10 ring-1 ring-nz-primary/25' : 'border-nz-outline-variant/70 bg-nz-surface/50'
                              }`}
                            >
                              <span className="relative h-12 w-full overflow-hidden rounded-[var(--nz-radius)] border border-nz-outline-variant/60 bg-gradient-to-b from-nz-primary/15 via-nz-surface/50 to-nz-surface-high/60">
                                <span className={`absolute left-1/2 flex -translate-x-1/2 items-center justify-center gap-1.5 bg-nz-surface-low px-2 shadow-sm ${
                                  option.dockTop ? 'top-0 h-7 w-28 rounded-b-[12px]' : 'top-2.5 h-5.5 w-24 rounded-full border border-nz-on-surface/20'
                                }`}>
                                  <span className="h-2.5 w-2.5 rounded-full bg-nz-primary/80" />
                                  <span className="h-1.5 w-10 rounded-full bg-nz-on-surface/30" />
                                </span>
                              </span>
                              <span className="flex items-center justify-between gap-2">
                                <span className="flex flex-col">
                                  <span className="font-label text-[12px] font-semibold text-nz-on-surface">{option.label}</span>
                                  <span className="font-body text-[10.5px] text-nz-on-surface-variant">{option.description}</span>
                                </span>
                                {selected && <Icon name="check_circle" size={14} className="text-nz-primary shrink-0" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div>
                        <span className="font-label text-[12px] font-semibold text-nz-on-surface">
                          {isAr ? 'المعروض عند التصغير' : 'Minimized pill shows'}
                        </span>
                        <p className="font-body text-[11.5px] text-nz-on-surface-variant mt-0.5">
                          {isAr ? 'اختر ما يظهر على الشريط وهو مصغّر.' : 'Choose what appears when collapsed.'}
                        </p>
                      </div>
                      {(() => {
                        const modalPillOptions = [
                          ...(islamic
                            ? [{
                                value: 'next-prayer' as const,
                                label: isAr ? 'الصلاة التالية' : 'Next prayer',
                                icon: 'dark_mode',
                                text: isAr ? 'المغرب · ١س ٤د' : 'Maghrib · 1h 4m',
                                gold: true,
                              }]
                            : []),
                          { value: 'up-next' as const, label: isAr ? 'القادم في يومك' : 'Up next', icon: 'calendar_clock', text: isAr ? 'خلال ١٨د · اجتماع' : 'in 18m · Sync' },
                          { value: 'clock' as const, label: isAr ? 'الوقت المحلي' : 'Local time', icon: 'schedule', text: formatClock(isAr) },
                          { value: 'focus' as const, label: isAr ? 'مؤقت التركيز' : 'Focus timer', icon: 'timer', text: '25:00' },
                          { value: 'task' as const, label: isAr ? 'المهمة التالية' : 'Next task', icon: 'list_checks', text: isAr ? 'مراجعة الخطة' : 'Review plan' },
                          { value: 'habits' as const, label: isAr ? 'عادات اليوم' : 'Habits', icon: 'habits', text: isAr ? '3/5 عادات' : '3/5 habits' },
                          { value: 'focus-goal' as const, label: isAr ? 'هدف التركيز' : 'Focus goal', icon: 'flame', text: isAr ? '45/60 د' : '45/60m goal' },
                          { value: 'note' as const, label: isAr ? 'ملاحظة سريعة' : 'Quick note', icon: 'sticky_note', text: isAr ? 'ملاحظة مثبتة' : 'Pinned note' },
                          ...(islamic && data.preferences.showTasbih
                            ? [{
                                value: 'tasbih' as const,
                                label: isAr ? 'عدّاد التسبيح' : 'Tasbih',
                                icon: 'tasbih',
                                text: isAr ? 'سبحان الله · 12/33' : 'Tasbih · 12/33',
                                gold: true,
                              }]
                            : []),
                        ];
                        const containerClass =
                          modalPillOptions.length === 9
                            ? 'grid grid-cols-1 gap-2 sm:grid-cols-3'
                            : modalPillOptions.length === 8
                              ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4'
                              : 'flex flex-wrap justify-center gap-2';
                        return (
                          <div
                            className={containerClass}
                            role="radiogroup"
                            aria-label={isAr ? 'المعروض عند التصغير' : 'Minimized pill content'}
                          >
                            {modalPillOptions.map((option) => {
                              const selected = resolvedIslandCollapsedContent === option.value;
                              const isGold = 'gold' in option && Boolean(option.gold);
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  onClick={() => {
                                    setDesktopIslandCollapsedContent(option.value);
                                    updatePreferences({ desktopIslandCollapsedContent: option.value });
                                  }}
                                  className={`rounded-[var(--nz-radius-md)] border p-2.5 text-start transition-colors ${
                                    modalPillOptions.length === 7 ? 'w-full sm:w-[calc(33.333%-0.35rem)]' : ''
                                  } ${
                                    selected
                                      ? isGold
                                        ? 'border-gold/60 bg-gold/10 ring-1 ring-gold/25'
                                        : 'border-nz-primary/60 bg-nz-primary/10 ring-1 ring-nz-primary/25'
                                      : 'border-nz-outline-variant/70 bg-nz-surface/50'
                                  }`}
                                >
                                  <span className="flex h-10 items-center gap-2 rounded-full border border-nz-outline-variant/70 bg-nz-surface-low px-2.5">
                                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                                      isGold ? 'bg-gold/15 text-gold' : 'bg-nz-primary/12 text-nz-primary'
                                    }`}>
                                      <Icon name={option.icon} size={13} />
                                    </span>
                                    <span className="min-w-0 flex-1 truncate font-label text-[10.5px] font-semibold text-nz-on-surface">{option.text}</span>
                                    {selected && <Icon name="check_circle" size={13} className={isGold ? 'text-gold shrink-0' : 'text-nz-primary shrink-0'} />}
                                  </span>
                                  <span className="mt-1.5 block font-label text-[11.5px] font-medium text-nz-on-surface">{option.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                      </>
                    )}
                    {!desktopIslandEnabled && (
                      <div className="rounded-[var(--nz-radius-md)] border border-nz-outline-variant/65 bg-nz-surface/35 p-3">
                        <div className="font-label text-[11px] text-nz-on-surface-variant mb-2">
                          {isAr ? 'معاينة الشريط' : 'Island preview'}
                        </div>
                        <div className="relative h-16 overflow-hidden rounded-[var(--nz-radius)] border border-nz-outline-variant/60 bg-gradient-to-b from-nz-primary/15 via-nz-surface/50 to-nz-surface-high/60">
                          <div className={`absolute left-1/2 flex h-9 w-[220px] max-w-[85%] -translate-x-1/2 items-center gap-2 border border-nz-outline-variant/70 bg-nz-surface-low px-3 shadow-md ${
                            desktopIslandDockTop ? 'top-0 rounded-b-[14px]' : 'top-3 rounded-full'
                          }`}>
                            <Icon
                              name={
                                resolvedIslandCollapsedContent === 'next-prayer'
                                  ? 'dark_mode'
                                  : resolvedIslandCollapsedContent === 'up-next'
                                    ? 'calendar_clock'
                                    : resolvedIslandCollapsedContent === 'clock'
                                      ? 'schedule'
                                      : resolvedIslandCollapsedContent === 'focus'
                                        ? 'timer'
                                        : resolvedIslandCollapsedContent === 'task'
                                          ? 'list_checks'
                                          : resolvedIslandCollapsedContent === 'habits'
                                            ? 'habits'
                                            : resolvedIslandCollapsedContent === 'focus-goal'
                                              ? 'flame'
                                              : resolvedIslandCollapsedContent === 'note'
                                                ? 'sticky_note'
                                                : 'tasbih'
                              }
                              size={15}
                              className={resolvedIslandCollapsedContent === 'next-prayer' || resolvedIslandCollapsedContent === 'tasbih' ? 'text-gold shrink-0' : 'text-nz-primary shrink-0'}
                            />
                            <span className="truncate font-label text-[11.5px] font-semibold text-nz-on-surface">
                              {resolvedIslandCollapsedContent === 'next-prayer'
                                ? isAr ? 'المغرب · ١س ٤د' : 'Maghrib · 1h 4m'
                                : resolvedIslandCollapsedContent === 'up-next'
                                  ? isAr ? 'خلال ١٨د · اجتماع' : 'in 18m · Design sync'
                                  : resolvedIslandCollapsedContent === 'clock'
                                    ? formatClock(isAr)
                                    : resolvedIslandCollapsedContent === 'focus'
                                      ? '25:00'
                                      : resolvedIslandCollapsedContent === 'task'
                                        ? isAr ? 'مراجعة الخطة' : 'Review plan'
                                        : resolvedIslandCollapsedContent === 'habits'
                                          ? isAr ? 'العادات · 3/5' : 'Habits · 3/5'
                                          : resolvedIslandCollapsedContent === 'focus-goal'
                                            ? isAr ? '45/60 د' : '45/60m goal'
                                            : resolvedIslandCollapsedContent === 'note'
                                              ? isAr ? 'ملاحظة مثبتة' : 'Pinned note'
                                              : isAr ? 'سبحان الله · 12/33' : 'Tasbih · 12/33'}
                            </span>
                          </div>
                        </div>
                        <p className="mt-2 font-body text-[11px] text-nz-on-surface-variant">
                          {isAr ? 'فعّل الشريط العائم لتخصيصه.' : 'Enable the island to customize it.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {step === 5 && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h2 className={`${isAr ? 'font-arabic text-[27px] leading-[1.25]' : 'font-display text-[22px]'} text-nz-on-surface`}>
                        {isAr ? 'كل شيء جاهز' : 'All set'}
                      </h2>
                      <p className="font-body text-[13px] text-nz-on-surface-variant mt-1">
                        {isAr
                          ? 'أضف حزمة عادات جاهزة أو ابدأ مباشرة.'
                          : 'Add a starter habit pack or finish setup.'}
                      </p>
                    </div>

                    {/* Clean Unboxed Summary Strip with Hairline Dividers */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-nz-outline-variant/60">
                      <div className="min-w-0">
                        <div className="font-label text-[10.5px] text-nz-on-surface-variant">{isAr ? 'الاسم' : 'Name'}</div>
                        <div className="font-body text-[13px] font-semibold text-nz-on-surface truncate">
                          {trimmedName || (isAr ? 'غير محدد' : 'Not set')}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="font-label text-[10.5px] text-nz-on-surface-variant">{isAr ? 'المظهر' : 'Theme'}</div>
                        <div className="font-body text-[13px] font-semibold text-nz-on-surface truncate flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: accentColor }} />
                          <span className="truncate">{isAr ? (theme === 'dark' ? 'داكن' : 'فاتح') : theme === 'dark' ? 'Dark' : 'Light'}</span>
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="font-label text-[10.5px] text-nz-on-surface-variant">{isAr ? 'هدف التركيز' : 'Focus goal'}</div>
                        <div className="font-mono text-[13px] font-semibold text-nz-on-surface tabular-nums">
                          {dailyFocusTarget} {isAr ? 'د' : 'min'}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="font-label text-[10.5px] text-nz-on-surface-variant">{isAr ? 'الصلاة' : 'Prayers'}</div>
                        <div className="font-body text-[13px] font-semibold text-nz-on-surface truncate">
                          {islamic ? cityLabel : isAr ? 'مخفية' : 'Off'}
                        </div>
                      </div>
                    </div>

                    {/* Optional 1-Click Starter Habit Packs */}
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-[12px] font-semibold text-nz-on-surface">
                          {isAr ? 'حزم عادات اختيارية للبداية' : 'Optional starter habit packs'}
                        </span>
                        {selectedHabitPresets.length > 0 && (
                          <span className="font-mono text-[11px] text-nz-primary tabular-nums">
                            +{selectedHabitPresets.length} {isAr ? 'عادات' : 'habits'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-2">
                        {availablePacks.map((pack) => {
                          const checked = selectedPacks.has(pack.id);
                          return (
                            <button
                              key={pack.id}
                              type="button"
                              onClick={() => togglePack(pack.id)}
                              className={`nz-row-glow rounded-[var(--nz-radius-md)] border px-3.5 py-2.5 flex items-center justify-between gap-3 text-start transition-colors ${
                                checked
                                  ? 'bg-nz-primary/10 border-nz-primary/60'
                                  : 'bg-nz-surface/55 border-nz-outline-variant/55 hover:border-nz-outline'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-8 h-8 rounded-[var(--nz-radius)] flex items-center justify-center shrink-0 transition-colors ${
                                    checked
                                      ? 'bg-nz-primary/20 text-nz-primary'
                                      : 'bg-nz-surface-high text-nz-on-surface-variant'
                                  }`}
                                >
                                  <Icon name={pack.icon} size={15} />
                                </span>
                                <div className="min-w-0">
                                  <div className="font-label text-[13px] font-semibold text-nz-on-surface truncate">
                                    {isAr ? pack.labelAr : pack.labelEn}
                                  </div>
                                  <div className="font-body text-[11.5px] text-nz-on-surface-variant truncate">
                                    {isAr ? pack.descAr : pack.descEn}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                  checked
                                    ? 'bg-nz-primary border-nz-primary text-nz-on-primary'
                                    : 'border-nz-outline-variant bg-nz-surface-lowest'
                                }`}
                              >
                                {checked && <Icon name="check" size={11.5} strokeWidth={3} className="nz-check-pop" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          {!finishing && (
            <div className="relative px-6 py-3.5 border-t border-nz-outline-variant/65 bg-nz-surface-low/95 flex items-center justify-between gap-3 shrink-0">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => goToStep((step - 1) as SetupStep)}
                  className="nz-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 rounded-[var(--nz-radius)] font-label text-[12.5px] text-nz-on-surface-variant"
                >
                  <Icon name="chevron_left" size={14} className="rtl:rotate-180" />
                  <span>{isAr ? 'رجوع' : 'Back'}</span>
                </button>
              ) : (
                <span className="font-mono text-[11px] text-nz-on-surface-variant/75 tabular-nums">
                  {isAr ? `${step} / ٥` : `Step ${step} of 5`}
                </span>
              )}

              {step < 5 ? (
                <button
                  type="button"
                  onClick={() => goToStep((step + 1) as SetupStep)}
                  className="nz-btn-glow inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold whitespace-nowrap"
                >
                  <span>{isAr ? 'متابعة' : 'Continue'}</span>
                  <Icon name="arrow_forward" size={14} strokeWidth={2.2} className="rtl:rotate-180" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinish}
                  className="nz-btn-glow inline-flex items-center gap-1.5 px-5 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold whitespace-nowrap"
                >
                  <span>{isAr ? 'ابدأ استخدام نظملي' : 'Start using Nazmli'}</span>
                  <Icon name="arrow_forward" size={14} strokeWidth={2.2} className="rtl:rotate-180" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
