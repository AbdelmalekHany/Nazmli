import type {
  AppDataState,
  AyahItem,
  AzkarItem,
  DhikrPhrase,
  DuaaItem,
  PrayerKey,
  PrayerSchedule,
  PreferencesState,
  ViewId,
} from '../types/nazmli';
import {
  localizeCategory,
  localizePrayerName,
  localizePriority,
} from './i18n';
import { formatHabitSchedule } from './habits';
import { formatCountdown } from './prayerTimes';

export interface SearchableItem {
  id: string;
  label: string;
  sub: string;
  tag: string;
  icon: string;
  keywords: string;
  action: () => void;
}

export interface SearchIndexDeps {
  data: AppDataState;
  prayers: PrayerSchedule;
  todayISO: string;
  timerRunning: boolean;
  allAyat: AyahItem[];
  allAzkar: AzkarItem[];
  allDuaa: DuaaItem[];
  allDhikrPhrases: DhikrPhrase[];
  setActiveView: (view: ViewId) => void;
  setTaskDetailsId: (id: string | null) => void;
  setHabitCalendarId: (id: string | null) => void;
  openAddTaskModal: (defaultDate?: string) => void;
  setDailyReviewOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  startGuide?: () => void;
  setQuickNotesOpen?: (open: boolean) => void;
  toggleTimerRunning: () => void;
  toggleFullscreen: () => void;
  switchThemeMode: (mode: 'dark' | 'light') => void;
  updatePreferences: (patch: Partial<PreferencesState>) => void;
  tapTasbih: () => void;
  setTasbihPhrase: (index: number) => void;
  triggerAyahNow: () => Promise<void>;
  triggerAzkarNow: () => Promise<void>;
  triggerDuaaNow: () => Promise<void>;
  sendAyahItemNow: (item: AyahItem) => Promise<void>;
  sendAzkarItemNow: (item: AzkarItem) => Promise<void>;
  sendDuaaItemNow: (item: DuaaItem) => Promise<void>;
  pushNotification: (title: string, body: string, kind?: 'prayer' | 'task' | 'ayah' | 'system', sendExternal?: boolean) => Promise<void>;
}

const TOP_PREF_SECTIONS = new Set([
  'pref-appearance',
  'pref-profile',
  'pref-alarms',
  'pref-islamic',
  'pref-window',
  'pref-backup',
]);

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function pulseElementHighlight(el: HTMLElement) {
  const classes = ['ring-2', 'ring-nz-primary/70', 'ring-offset-2', 'ring-offset-nz-bg', 'transition-shadow'];
  el.classList.add(...classes);
  window.setTimeout(() => {
    el.classList.remove(...classes);
  }, 1600);
}

function jumpToPreferenceSection(setActiveView: (v: ViewId) => void, targetId: string) {
  setActiveView('preferences');
  const isTopSection = TOP_PREF_SECTIONS.has(targetId);
  let attempts = 0;
  const tryScroll = () => {
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: isTopSection ? 'start' : 'center' });
      pulseElementHighlight(el);
      return;
    }
    if (attempts < 20) {
      attempts += 1;
      window.setTimeout(tryScroll, 50);
    }
  };
  window.setTimeout(tryScroll, 40);
}

export function buildSearchItems(deps: SearchIndexDeps, rawQuery: string): SearchableItem[] {
  const {
    data,
    prayers,
    todayISO,
    timerRunning,
    allAyat,
    allAzkar,
    allDuaa,
    allDhikrPhrases,
    setActiveView,
    setTaskDetailsId,
    setHabitCalendarId,
    openAddTaskModal,
    setDailyReviewOpen,
    setShortcutsOpen,
    startGuide,
    setQuickNotesOpen,
    toggleTimerRunning,
    toggleFullscreen,
    switchThemeMode,
    updatePreferences,
    tapTasbih,
    setTasbihPhrase,
    triggerAyahNow,
    triggerAzkarNow,
    triggerDuaaNow,
    sendAyahItemNow,
    sendAzkarItemNow,
    sendDuaaItemNow,
    pushNotification,
  } = deps;

  const isAr = data.preferences.language === 'ar';
  const q = normalizeSearchText(rawQuery);

  const navItems: SearchableItem[] = [
    {
      id: 'nav-home',
      label: isAr ? 'الانتقال إلى الرئيسية' : 'Go to Home',
      sub: isAr ? 'نظرة عامة، السلسلة، والصلاة القادمة' : 'Overview, streak, and next prayer',
      tag: isAr ? 'انتقال' : 'View',
      icon: 'home',
      keywords: 'home overview dashboard الرئيسية نظرة عامة',
      action: () => setActiveView('home'),
    },
    {
      id: 'nav-today',
      label: isAr ? 'الانتقال إلى اليوم' : 'Go to Today',
      sub: isAr ? 'الجدول اليومي، الصلوات، والمراجعة المسائية' : 'Daily schedule, prayers, and evening review',
      tag: isAr ? 'انتقال' : 'View',
      icon: 'today',
      keywords: 'today schedule agenda prayers tasbih اليوم الجدول',
      action: () => setActiveView('today'),
    },
    {
      id: 'nav-planner',
      label: isAr ? 'الانتقال إلى المخطط' : 'Go to Planner',
      sub: isAr ? 'التقويم والجدولة الأسبوعية' : 'Calendar & weekly time-blocking',
      tag: isAr ? 'انتقال' : 'View',
      icon: 'calendar_month',
      keywords: 'planner calendar week schedule المخطط التقويم الأسبوع',
      action: () => setActiveView('planner'),
    },
    {
      id: 'nav-tasks',
      label: isAr ? 'الانتقال إلى المهام' : 'Go to Tasks',
      sub: isAr
        ? `${data.tasks.filter((t) => !t.completed && !t.failed).length} مهام مفتوحة`
        : `${data.tasks.filter((t) => !t.completed && !t.failed).length} open tasks`,
      tag: isAr ? 'انتقال' : 'View',
      icon: 'check_circle',
      keywords: 'tasks todo backlog list المهام قائمة',
      action: () => setActiveView('tasks'),
    },
    {
      id: 'nav-pomodoro',
      label: isAr ? 'الانتقال إلى التركيز' : 'Go to Focus',
      sub: isAr ? 'مؤقت التركيز والاستراحات والجلسات' : 'Focus timer, breaks & deep sessions',
      tag: isAr ? 'انتقال' : 'View',
      icon: 'timer',
      keywords: 'focus pomodoro timer break جلسة تركيز مؤقت بومودورو',
      action: () => setActiveView('pomodoro'),
    },
    {
      id: 'nav-habits',
      label: isAr ? 'الانتقال إلى العادات' : 'Go to Habits',
      sub: isAr ? `${data.habits.length} عادات متتابعة` : `${data.habits.length} tracked habits & streaks`,
      tag: isAr ? 'انتقال' : 'View',
      icon: 'spa',
      keywords: 'habits streaks tracker العادات السلاسل',
      action: () => setActiveView('habits'),
    },
    {
      id: 'nav-analytics',
      label: isAr ? 'الانتقال إلى التحليلات' : 'Go to Analytics',
      sub: isAr ? 'التقدم، الأوسمة، وسجل النشاط' : 'XP progress, badges & activity history',
      tag: isAr ? 'انتقال' : 'View',
      icon: 'analytics',
      keywords: 'analytics stats xp badges history التحليلات الإحصاءات الأوسمة',
      action: () => setActiveView('analytics'),
    },
    {
      id: 'nav-prefs',
      label: isAr ? 'فتح التفضيلات' : 'Open Preferences',
      sub: isAr ? 'المظهر، المدينة، التذكيرات، والنسخ الاحتياطي' : 'Appearance, location, reminders & backup',
      tag: isAr ? 'انتقال' : 'View',
      icon: 'settings',
      keywords: 'preferences settings theme colors التفضيلات الإعدادات',
      action: () => setActiveView('preferences'),
    },
  ];

  const p = data.preferences;
  const prefTag = isAr ? 'إعدادات' : 'Settings';

  const prefSections: SearchableItem[] = [
    {
      id: 'pref-appearance',
      label: isAr ? 'المظهر' : 'Appearance',
      sub: isAr ? `${p.bgPresetName} · ${p.accentPresetName}` : `${p.bgPresetName} · ${p.accentPresetName}`,
      tag: prefTag,
      icon: 'tune',
      keywords: 'appearance theme colors background style accent secondary dark light palette المظهر الألوان الخلفية السمة الثيم',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-appearance'),
    },
    {
      id: 'pref-profile',
      label: isAr ? 'الملف والأهداف' : 'Profile & Goals',
      sub: isAr ? `الهدف اليومي: ${p.dailyFocusTarget}د · أسبوعياً: ${p.weeklyGoal}` : `Daily focus: ${p.dailyFocusTarget}m · Weekly goal: ${p.weeklyGoal}`,
      tag: prefTag,
      icon: 'award',
      keywords: 'profile name goal working hours focus target week starts calendar الملف الاسم الهدف ساعات العمل الأسبوع',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-profile'),
    },
    {
      id: 'pref-alarms',
      label: isAr ? 'التنبيهات والأصوات' : 'Alarms & Sound',
      sub: isAr ? 'تنبيه المهام، المراجعة المسائية، نغمة المنبه، والنغمات' : 'Task alerts, evening review, alarm tone & sound cues',
      tag: prefTag,
      icon: 'notifications',
      keywords: 'alarms notifications alerts sounds tone audio cues volume breaks review التنبيهات الإشعارات الأصوات المنبه النغمات',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-alarms'),
    },
    {
      id: 'pref-islamic',
      label: isAr ? 'الصلاة والتذكيرات' : 'Prayer & Reminders',
      sub: isAr ? `${p.city} · ${p.calculationMethod}` : `${p.city} · ${p.calculationMethod}`,
      tag: prefTag,
      icon: 'mosque',
      keywords: 'islamic prayer adhan athan azkar ayah duaa qibla city method asr quiet hours الصلاة الأذان الأذكار الآيات الدعاء المدينة',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-islamic'),
    },
    {
      id: 'pref-window',
      label: isAr ? 'النافذة والخلفية' : 'Window & Tray',
      sub: isAr ? 'وضع الشاشة، عند الإغلاق، الشريط العائم، والتشغيل التلقائي' : 'Screen mode, close behavior, Desktop Island & startup',
      tag: prefTag,
      icon: 'fullscreen',
      keywords: 'window tray startup screen mode maximize fullscreen taskbar island النافذة الشريط العائم ملء الشاشة الإغلاق بدء التشغيل تشغيل تلقائي خلفية',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-window'),
    },
    {
      id: 'pref-backup',
      label: isAr ? 'النسخ والاستعادة' : 'Backup & Restore',
      sub: isAr ? `آخر نسخة: ${p.lastBackupAt}` : `Last backup: ${p.lastBackupAt}`,
      tag: prefTag,
      icon: 'download',
      keywords: 'backup export import restore json save copy data النسخ الاحتياطي تصدير استعادة بيانات',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-backup'),
    },
  ];

  const prefSettingItems: SearchableItem[] = [
    {
      id: 'set-colors',
      label: isAr ? 'الألوان (الخلفية واللون المميز والثانوي)' : 'Colors (Background, Accent & Secondary)',
      sub: isAr ? `المظهر · ${p.bgPresetName} · ${p.accentPresetName}` : `Appearance · ${p.bgPresetName} · ${p.accentPresetName}`,
      tag: prefTag,
      icon: 'tune',
      keywords: 'background color accent secondary custom hex picker theme palette لون خلفية مميز ثانوي ألوان مخصصة',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-appearance'),
    },
    {
      id: 'set-bg-style',
      label: isAr ? 'نمط الخلفية' : 'Background style',
      sub: isAr ? `المظهر · ${p.bgStyle}` : `Appearance · ${p.bgStyle}`,
      tag: prefTag,
      icon: 'layers',
      keywords: 'background style pattern geometric glow dots grid waves starfield lattice rings plain نمط خلفية زخرفة هندسي نجوم',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-bg-style'),
    },
    {
      id: 'set-text-size',
      label: isAr ? 'حجم النص وكثافة النمط والزوايا' : 'Text size, Pattern & Corner roundness',
      sub: isAr ? `المظهر · النص: ${p.textSize} · الزوايا: ${p.cornerRoundness}` : `Appearance · Text: ${p.textSize} · Corners: ${p.cornerRoundness}`,
      tag: prefTag,
      icon: 'tune',
      keywords: 'font text size scale compact large corner roundness sharp soft pattern intensity sidebar default collapsed expanded خط حجم النص زوايا قائمة جانبية كثافة',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-layout-options'),
    },
    {
      id: 'set-profile-name',
      label: isAr ? 'الاسم وأهداف المهام والتركيز' : 'Your name, Weekly goal & Daily focus target',
      sub: isAr ? `الملف والأهداف · ${p.userName || '—'} · ${p.weeklyGoal} مهام · ${p.dailyFocusTarget}د` : `Profile & Goals · ${p.userName || '—'} · ${p.weeklyGoal} tasks · ${p.dailyFocusTarget}m`,
      tag: prefTag,
      icon: 'award',
      keywords: 'your name greeting weekly goal tasks daily focus target minutes week starts on monday saturday sunday اسمك التحية هدف أسبوعي يومي بداية الأسبوع',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-profile'),
    },
    {
      id: 'set-task-reminder',
      label: isAr ? 'تذكيري عند بداية المهمة' : 'Remind me when a task starts',
      sub: isAr ? `التنبيهات والأصوات · ${p.remindTaskStart ? `مفعّل (قبل ${p.taskLeadTime}د)` : 'معطّل'}` : `Alarms & Sound · ${p.remindTaskStart ? `On (${p.taskLeadTime}m before)` : 'Off'}`,
      tag: prefTag,
      icon: 'notifications',
      keywords: 'task start reminder alert lead time before تنبيه تذكير بداية مهمة قبل دقائق',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-task-reminder'),
    },
    {
      id: 'set-evening-review',
      label: isAr ? 'تذكير المراجعة المسائية' : 'Evening review prompt',
      sub: isAr ? `التنبيهات والأصوات · ${p.eveningReviewEnabled ? p.eveningReviewTime : 'معطّل'}` : `Alarms & Sound · ${p.eveningReviewEnabled ? p.eveningReviewTime : 'Off'}`,
      tag: prefTag,
      icon: 'calendar_check',
      keywords: 'evening review wrap up prompt time daily check in مراجعة مسائية ملخص اليوم وقت',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-evening-review'),
    },
    {
      id: 'set-auto-breaks',
      label: isAr ? 'بدء الاستراحة تلقائياً بعد التركيز' : 'Auto-start breaks after focus',
      sub: isAr ? `التنبيهات والأصوات · ${p.autoStartBreaks ? 'مفعّل' : 'معطّل'}` : `Alarms & Sound · ${p.autoStartBreaks ? 'On' : 'Off'}`,
      tag: prefTag,
      icon: 'timer',
      keywords: 'auto start break breaks pomodoro focus timer automatic استراحة تلقائي تركيز مؤقت بومودورو',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-auto-breaks'),
    },
    {
      id: 'set-alarm-tone',
      label: isAr ? 'نغمة التنبيه والمدة' : 'Alarm tone & length',
      sub: isAr ? `التنبيهات والأصوات · ${p.alarmTone} · ${p.alarmLength}s` : `Alarms & Sound · ${p.alarmTone} · ${p.alarmLength}s`,
      tag: prefTag,
      icon: 'volume_up',
      keywords: 'alarm tone ringtone chime bell length duration preview sound نغمة منبه تنبيه صوت مدة جرس رنين',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-alarm-tone'),
    },
    {
      id: 'set-sound-cues',
      label: isAr ? 'نغمات الإشعارات ومستوى الصوت' : 'Sound Cues & volume',
      sub: isAr ? `التنبيهات والأصوات · ${p.voiceCuesEnabled ? `${Math.round(p.voiceCuesVolume * 100)}%` : 'معطّل'}` : `Alarms & Sound · ${p.voiceCuesEnabled ? `${Math.round(p.voiceCuesVolume * 100)}%` : 'Off'}`,
      tag: prefTag,
      icon: 'volume_up',
      keywords: 'sound cues volume voice audio harmonic toggle chime tasbih task done focus مستوى الصوت نغمات إشعارات صوت',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-sound-cues'),
    },
    {
      id: 'set-ayah-reminders',
      label: isAr ? 'تكرار الآيات وعرضها' : 'Ayah reminder schedule & display',
      sub: isAr ? `الصلاة والتذكيرات · ${p.ayahEvery} · ${p.ayahDisplayMode}` : `Prayer & Reminders · ${p.ayahEvery} · ${p.ayahDisplayMode}`,
      tag: prefTag,
      icon: 'menu_book',
      keywords: 'ayah quran cadence interval random sequential arabic translation display every آية آيات قرآن تكرار ترجمة ترتيب',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-ayah-reminders'),
    },
    {
      id: 'set-azkar-reminders',
      label: isAr ? 'تكرار الأذكار وفئتها' : 'Azkar reminder schedule & collection',
      sub: isAr ? `الصلاة والتذكيرات · ${p.azkarEvery} · ${p.azkarFilter}` : `Prayer & Reminders · ${p.azkarEvery} · ${p.azkarFilter}`,
      tag: prefTag,
      icon: 'spa',
      keywords: 'azkar adhkar morning evening daily after prayer cadence interval collection أذكار ذكر صباح مساء بعد الصلاة تكرار',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-azkar-reminders'),
    },
    {
      id: 'set-duaa-reminders',
      label: isAr ? 'تكرار الأدعية وفئتها' : 'Duaa reminder schedule & collection',
      sub: isAr ? `الصلاة والتذكيرات · ${p.duaaEvery} · ${p.duaaFilter}` : `Prayer & Reminders · ${p.duaaEvery} · ${p.duaaFilter}`,
      tag: prefTag,
      icon: 'auto_awesome',
      keywords: 'duaa dua supplication quranic prophetic cadence interval collection دعاء أدعية قرآني نبوي تكرار',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-duaa-reminders'),
    },
    {
      id: 'set-quiet-hours',
      label: isAr ? 'ساعات الهدوء وإيقاف التنبيهات أثناء التركيز' : 'Quiet hours & pause during focus',
      sub: isAr ? `الصلاة والتذكيرات · ${p.quietHoursEnabled ? `${p.quietHoursStart}–${p.quietHoursEnd}` : 'معطّل'}` : `Prayer & Reminders · ${p.quietHoursEnabled ? `${p.quietHoursStart}–${p.quietHoursEnd}` : 'Off'}`,
      tag: prefTag,
      icon: 'notifications_off',
      keywords: 'quiet hours silence mute sleep pause notifications during focus do not disturb dnd ساعات الهدوء صمت إيقاف إشعارات أثناء التركيز',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-quiet-hours'),
    },
    {
      id: 'set-show-tasbih',
      label: isAr ? 'إظهار زر التسبيح في القائمة الجانبية' : 'Show Tasbih button in sidebar',
      sub: isAr
        ? `الصلاة والتذكيرات · ${p.showTasbih ? 'ظاهر' : 'مخفي'}`
        : `Prayer & Reminders · ${p.showTasbih ? 'Shown' : 'Hidden'}`,
      tag: prefTag,
      icon: 'mosque',
      keywords: 'tasbih button counter sidebar hide show optional toggle تسبيح مسبحة زر إخفاء إظهار القائمة الجانبية',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-show-tasbih'),
    },
    {
      id: 'set-islamic-library',
      label: isAr ? 'المكتبة الإسلامية (إضافة آيات وأذكار)' : 'Islamic Library (custom Ayah, Azkar, Duaa, Dhikr)',
      sub: isAr ? `الصلاة والتذكيرات · ${allAyat.length} آية · ${allAzkar.length} ذكر · ${allDuaa.length} دعاء` : `Prayer & Reminders · ${allAyat.length} ayahs · ${allAzkar.length} azkar · ${allDuaa.length} duaa`,
      tag: prefTag,
      icon: 'menu_book',
      keywords: 'islamic library custom add ayah azkar duaa dhikr tasbih browse manage مكتبة إسلامية إضافة آية ذكر دعاء تسبيح مخصص',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-islamic-library'),
    },
    {
      id: 'set-prayer-sound',
      label: isAr ? 'صوت الأذان وملف صوت مخصص' : 'Prayer time sound & Adhan file',
      sub: isAr ? `الصلاة والتذكيرات · ${p.customPrayerSoundName || p.prayerSound}` : `Prayer & Reminders · ${p.customPrayerSoundName || p.prayerSound}`,
      tag: prefTag,
      icon: 'mosque',
      keywords: 'adhan athan prayer sound makkah chime silent custom audio file upload صوت الأذان أذان مكة ملف صوتي مخصص صامت',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-prayer-sound'),
    },
    {
      id: 'set-prayer-times',
      label: isAr ? 'المدينة وطريقة الحساب ومذهب العصر' : 'City, Calculation method & Asr method',
      sub: isAr ? `الصلاة والتذكيرات · ${p.city} · ${p.calculationMethod} · ${p.asrMethod}` : `Prayer & Reminders · ${p.city} · ${p.calculationMethod} · ${p.asrMethod}`,
      tag: prefTag,
      icon: 'mosque',
      keywords: 'city location prayer times pre-prayer reminder calculation method asr hanafi shafi standard cairo mwl umm al qura isna مدينة موقع مواقيت الصلاة حساب مذهب العصر حنفي شافعي تذكير قبل الصلاة',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-prayer-times'),
    },
    {
      id: 'set-desktop-island',
      label: isAr ? 'الشريط العائم' : 'Desktop Island',
      sub: isAr ? `النافذة والخلفية · ${p.desktopIslandEnabled ? 'مفعّل' : 'معطّل'}` : `Window & Tray · ${p.desktopIslandEnabled ? 'Enabled' : 'Disabled'}`,
      tag: prefTag,
      icon: 'notifications',
      keywords: 'desktop island floating hover companion widget mini bar الشريط العائم نافذة عائمة',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-desktop-island'),
    },
    {
      id: 'set-window-behavior',
      label: isAr ? 'وضع الشاشة والإغلاق والتشغيل التلقائي' : 'Screen mode, Close behavior & Windows startup',
      sub: isAr ? `النافذة والخلفية · ${p.screenMode} · ${p.closeBehavior}` : `Window & Tray · ${p.screenMode} · ${p.closeBehavior}`,
      tag: prefTag,
      icon: 'fullscreen',
      keywords: 'screen mode fullscreen windowed close behavior minimize tray exit launch startup windows taskbar task count وضع الشاشة عند الإغلاق الخلفية تشغيل تلقائي بدء التشغيل عدد المهام',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-window'),
    },
    {
      id: 'set-backup-actions',
      label: isAr ? 'حفظ واستعادة النسخة الاحتياطية (JSON)' : 'Auto weekly backup, Export & Restore JSON',
      sub: isAr ? `النسخ والاستعادة · آخر نسخة: ${p.lastBackupAt}` : `Backup & Restore · Last: ${p.lastBackupAt}`,
      tag: prefTag,
      icon: 'download',
      keywords: 'auto weekly backup save export copy restore import paste json file data نسخ احتياطي أسبوعي حفظ تصدير استعادة لصق ملف',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-backup'),
    },
  ];

  const actionItems: SearchableItem[] = [
    {
      id: 'act-add-task',
      label: isAr ? 'إنشاء مهمة جديدة (N)' : 'Create new task (N)',
      sub: isAr ? 'فتح نافذة إضافة مهمة ليوم اليوم' : 'Open task modal for today',
      tag: isAr ? 'إجراء' : 'Action',
      icon: 'add_task',
      keywords: 'new add create task todo مهمة جديدة إضافة',
      action: () => openAddTaskModal(todayISO),
    },
    {
      id: 'act-timer-toggle',
      label: timerRunning
        ? isAr ? 'إيقاف مؤقت التركيز مؤقتاً (Space)' : 'Pause focus timer (Space)'
        : isAr ? 'بدء مؤقت التركيز (Space)' : 'Start focus timer (Space)',
      sub: isAr ? 'التحكم المباشر بجلسة البومودورو الحالية' : 'Control active Pomodoro timer',
      tag: isAr ? 'إجراء' : 'Action',
      icon: timerRunning ? 'pause' : 'play_arrow',
      keywords: 'start pause focus timer pomodoro بدء إيقاف مؤقت تركيز',
      action: () => toggleTimerRunning(),
    },
    {
      id: 'act-daily-review',
      label: isAr ? 'فتح المراجعة اليومية' : 'Open Daily Review',
      sub: isAr ? 'مراجعة إنجازات اليوم وملاحظات المساء' : 'Review today stats & evening notes',
      tag: isAr ? 'إجراء' : 'Action',
      icon: 'calendar_check',
      keywords: 'daily review evening reflection summary المراجعة اليومية المسائية',
      action: () => setDailyReviewOpen(true),
    },
    ...(setQuickNotesOpen
      ? [
          {
            id: 'act-quick-notes',
            label: isAr ? 'فتح الملاحظات السريعة' : 'Open Quick Notes',
            sub: isAr ? 'تدوين الأفكار السريعة، المسودة، وتحويلها لمهام' : 'Write quick thoughts, open scratchpad, or turn notes into tasks',
            tag: isAr ? 'إجراء' : 'Action',
            icon: 'edit',
            keywords: 'quick notes scratchpad memo ideas الملاحظات السريعة مسودة أفكار',
            action: () => setQuickNotesOpen(true),
          },
        ]
      : []),
    {
      id: 'act-theme',
      label: isAr
        ? `التبديل إلى الوضع ${data.preferences.theme === 'dark' ? 'الفاتح' : 'الداكن'}`
        : `Switch to ${data.preferences.theme === 'dark' ? 'Light' : 'Dark'} theme`,
      sub: isAr ? 'تبديل ألوان مساحة العمل مع الحفاظ على لوحتك' : 'Toggle theme while keeping your palette',
      tag: isAr ? 'إجراء' : 'Action',
      icon: data.preferences.theme === 'dark' ? 'light_mode' : 'dark_mode',
      keywords: 'theme dark light mode toggle المظهر الداكن الفاتح',
      action: () => switchThemeMode(data.preferences.theme === 'dark' ? 'light' : 'dark'),
    },
    {
      id: 'act-fullscreen',
      label: isAr ? 'تبديل وضع ملء الشاشة' : 'Toggle Fullscreen mode',
      sub: isAr ? 'توسيع أو إنهاء ملء الشاشة' : 'Enter or exit fullscreen display',
      tag: isAr ? 'إجراء' : 'Action',
      icon: 'fullscreen',
      keywords: 'fullscreen maximize screen view ملء الشاشة تكبير',
      action: () => toggleFullscreen(),
    },
    {
      id: 'act-islamic-mode',
      label: data.preferences.islamicMode
        ? isAr ? 'إخفاء الميزات الإسلامية' : 'Hide Islamic features'
        : isAr ? 'تفعيل الميزات الإسلامية' : 'Enable Islamic features',
      sub: isAr ? 'مواقيت الصلاة، التسبيح، والآيات والأذكار' : 'Prayer times, Tasbih, and Ayah/Azkar reminders',
      tag: isAr ? 'إجراء' : 'Action',
      icon: 'mosque',
      keywords: 'islamic mode toggle prayers tasbih الوضع الإسلامي',
      action: () => updatePreferences({ islamicMode: !data.preferences.islamicMode }),
    },
    {
      id: 'act-shortcuts',
      label: isAr ? 'اختصارات لوحة المفاتيح (?)' : 'Keyboard shortcuts (?)',
      sub: isAr ? 'عرض جميع الاختصارات السريعة لسطح المكتب' : 'View all desktop quick keys',
      tag: isAr ? 'إجراء' : 'Action',
      icon: 'keyboard',
      keywords: 'keyboard shortcuts hotkeys keys الاختصارات لوحة المفاتيح',
      action: () => setShortcutsOpen(true),
    },
    ...(startGuide
      ? [
          {
            id: 'act-guide',
            label: isAr ? 'جولة تعريفية للتطبيق' : 'Take the app guide',
            sub: isAr ? 'شرح تفاعلي مباشر على الشاشة لأماكن الميزات' : 'Interactive on-screen tour of where everything is',
            tag: isAr ? 'إجراء' : 'Action',
            icon: 'info',
            keywords: 'guide tour onboarding walkthrough help tutorial دليل جولة شرح مساعدة',
            action: () => startGuide(),
          },
        ]
      : []),
    ...(data.preferences.islamicMode
      ? [
          ...(data.preferences.showTasbih
            ? [
                {
                  id: 'act-tasbih-tap',
                  label: isAr ? 'تسبيح الآن (+1)' : 'Tap Tasbih (+1)',
                  sub: `${data.tasbih.count}/${data.tasbih.target} · ${isAr ? (allDhikrPhrases[data.tasbih.phraseIndex % allDhikrPhrases.length]?.ar ?? '') : (allDhikrPhrases[data.tasbih.phraseIndex % allDhikrPhrases.length]?.en ?? '')}`,
                  tag: isAr ? 'إجراء' : 'Action',
                  icon: 'bolt',
                  keywords: 'tasbih dhikr count subhanallah alhamdulillah تسبيح ذكر',
                  action: () => tapTasbih(),
                },
              ]
            : []),
          {
            id: 'act-send-ayah',
            label: isAr ? 'إرسال تذكير آية الآن' : 'Send Ayah reminder now',
            sub: isAr ? 'يستخدم إعدادات العرض والترتيب الحالية' : 'Uses your configured display & order settings',
            tag: isAr ? 'إجراء' : 'Action',
            icon: 'menu_book',
            keywords: 'ayah quran reminder send آية قرآن تذكير',
            action: () => {
              void triggerAyahNow();
            },
          },
          {
            id: 'act-send-azkar',
            label: isAr ? 'إرسال تذكير أذكار الآن' : 'Send Azkar reminder now',
            sub: isAr ? 'يستخدم إعدادات الفئة والعرض الحالية' : 'Uses your configured category & display settings',
            tag: isAr ? 'إجراء' : 'Action',
            icon: 'spa',
            keywords: 'azkar adhkar dhikr reminder send أذكار ذكر تذكير',
            action: () => {
              void triggerAzkarNow();
            },
          },
          {
            id: 'act-send-duaa',
            label: isAr ? 'إرسال دعاء الآن' : 'Send Duaa reminder now',
            sub: isAr ? 'يستخدم إعدادات فئة الدعاء والعرض الحالية' : 'Uses your configured Duaa category & display settings',
            tag: isAr ? 'إجراء' : 'Action',
            icon: 'bolt',
            keywords: 'duaa dua prayer supplication send دعاء',
            action: () => {
              void triggerDuaaNow();
            },
          },
        ]
      : []),
    {
      id: 'act-test-notif',
      label: isAr ? 'إرسال إشعار تجريبي' : 'Send test floating alert',
      sub: isAr ? 'تجربة عرض الإشعارات واحدة تلو الأخرى' : 'Tests the single-slot floating popup queue',
      tag: isAr ? 'إجراء' : 'Action',
      icon: 'notifications_active',
      keywords: 'test notification alert popup إشعار تنبيه تجريبي',
      action: () => {
        void pushNotification(
          isAr ? 'إشعار تجريبي' : 'Nazmli Notification Test',
          isAr ? 'مثال على إشعار داخل التطبيق.' : 'Sample in-app notification.',
          'system',
          true
        );
      },
    },
  ];

  const prayerKeys: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const prayedToday = data.prayedByDate[todayISO] ?? [];
  const prayerRows: SearchableItem[] = data.preferences.islamicMode
    ? prayerKeys.map((key) => {
        const enLabel = localizePrayerName(key, false);
        const arLabel = localizePrayerName(key, true);
        const time = prayers[key];
        const isLogged = prayedToday.includes(key);
        const isNext = prayers.nextPrayer.key === key;
        const sub = isLogged
          ? isAr ? 'مؤداة اليوم · عرض في اليوم' : 'Logged today · Open Today'
          : isNext
            ? isAr
              ? `الصلاة القادمة خلال ${formatCountdown(prayers.nextPrayer.minutesUntil, true)}`
              : `Next prayer in ${formatCountdown(prayers.nextPrayer.minutesUntil, false)}`
            : isAr
              ? 'مجدولة اليوم · عرض في اليوم'
              : 'Scheduled today · Open Today';
        return {
          id: `prayer-${key}`,
          label: `${isAr ? `صلاة ${arLabel}` : `${enLabel} Prayer`} — ${time}`,
          sub,
          tag: isAr ? 'صلاة' : 'Prayer',
          icon: isLogged ? 'check_circle' : 'mosque',
          keywords: `${enLabel} ${arLabel} ${key} ${time} prayer صلاة`,
          action: () => setActiveView('today'),
        };
      })
    : [];

  const taskRows: SearchableItem[] = data.tasks.map((task) => {
    const subtaskText = task.subtasks?.map((s) => s.title).join(' ') ?? '';
    const statusText = task.completed
      ? isAr ? 'مكتملة' : 'Done'
      : task.failed
        ? isAr ? 'فائتة' : 'Missed'
        : localizePriority(task.priority, isAr);
    return {
      id: `task-${task.id}`,
      label: task.title,
      sub: `${task.dueDate}${task.startTime ? ` · ${task.startTime}` : ''} · ${localizeCategory(task.category, isAr)} · ${statusText}`,
      tag: isAr ? 'مهمة' : 'Task',
      icon: task.completed ? 'task_alt' : task.failed ? 'x_circle' : 'radio_button_unchecked',
      keywords: `${task.title} ${task.notes ?? ''} ${subtaskText} ${task.category} ${localizeCategory(task.category, true)} ${task.priority} ${localizePriority(task.priority, true)} ${task.dueDate}`,
      action: () => setTaskDetailsId(task.id),
    };
  });

  const listNameById = new Map(data.habitLists.map((l) => [l.id, l.name]));
  const habitRows: SearchableItem[] = data.habits
    .filter((habit) => data.preferences.islamicMode || !habit.spiritual)
    .map((habit) => {
    const listName = listNameById.get(habit.listId) ?? '';
    const doneToday = habit.completedDates.includes(todayISO);
    const displayName = isAr ? habit.nameAr || habit.name : habit.name;
    return {
      id: `habit-${habit.id}`,
      label: displayName,
      sub: `${listName ? `${listName} · ` : ''}${doneToday ? (isAr ? 'منجزة اليوم' : 'Done today') : formatHabitSchedule(habit, isAr, data.preferences.weekStartsOn)}`,
      tag: isAr ? 'عادة' : 'Habit',
      icon: doneToday ? 'check_circle' : 'spa',
      keywords: `${habit.name} ${habit.nameAr} ${listName} ${habit.category} ${localizeCategory(habit.category, true)}`,
      action: () => setHabitCalendarId(habit.id),
    };
  });

  const libraryRows: SearchableItem[] =
    data.preferences.islamicMode && q.length >= 2
      ? [
          ...allAyat.map((a) => ({
            id: `lib-ayah-${a.id}`,
            label: isAr ? a.refAr || a.ref : a.ref,
            sub: (isAr ? a.arabic : a.translation).slice(0, 72),
            tag: isAr ? 'آية' : 'Ayah',
            icon: 'menu_book',
            keywords: `${a.arabic} ${a.translation} ${a.ref} ${a.refAr} ayah quran آية`,
            action: () => {
              void sendAyahItemNow(a);
            },
          })),
          ...allAzkar.map((z) => ({
            id: `lib-azkar-${z.id}`,
            label: isAr ? z.refAr || z.ref : z.ref,
            sub: (isAr ? z.arabic : z.translation).slice(0, 72),
            tag: isAr ? 'ذكر' : 'Azkar',
            icon: 'spa',
            keywords: `${z.arabic} ${z.translation} ${z.ref} ${z.refAr} ${z.category} azkar ذكر أذكار`,
            action: () => {
              void sendAzkarItemNow(z);
            },
          })),
          ...allDuaa.map((d) => ({
            id: `lib-duaa-${d.id}`,
            label: isAr ? d.refAr || d.ref : d.ref,
            sub: (isAr ? d.arabic : d.translation).slice(0, 72),
            tag: isAr ? 'دعاء' : 'Duaa',
            icon: 'bolt',
            keywords: `${d.arabic} ${d.translation} ${d.ref} ${d.refAr} ${d.category} duaa دعاء`,
            action: () => {
              void sendDuaaItemNow(d);
            },
          })),
          ...allDhikrPhrases.map((p, idx) => ({
            id: `lib-dhikr-${p.id}`,
            label: isAr ? p.ar : p.en,
            sub: p.meaning || (isAr ? 'تحديد هذا الذكر في المسبحة' : 'Select phrase in Tasbih counter'),
            tag: isAr ? 'تسبيح' : 'Dhikr',
            icon: 'mosque',
            keywords: `${p.ar} ${p.en} ${p.meaning ?? ''} tasbih dhikr تسبيح`,
            action: () => {
              setTasbihPhrase(idx);
              setActiveView('today');
            },
          })),
        ]
      : [];

  if (!q) {
    return [...navItems, ...actionItems.slice(0, 5), ...prayerRows.slice(0, 2), ...taskRows.slice(0, 4), ...habitRows.slice(0, 2)];
  }

  const all = [
    ...prefSettingItems,
    ...prefSections,
    ...taskRows,
    ...habitRows,
    ...prayerRows,
    ...navItems,
    ...actionItems,
    ...libraryRows,
  ];
  const tokens = q.split(' ').filter(Boolean);
  const scored: Array<{ item: SearchableItem; score: number }> = [];

  for (const item of all) {
    const labelNorm = normalizeSearchText(item.label);
    const subNorm = normalizeSearchText(item.sub);
    const kwNorm = normalizeSearchText(item.keywords);
    const tagNorm = normalizeSearchText(item.tag);
    const combined = `${labelNorm} ${subNorm} ${kwNorm} ${tagNorm}`;

    let score = 0;
    if (labelNorm === q) score = 120;
    else if (labelNorm.startsWith(q)) score = 100;
    else if (labelNorm.includes(q)) score = 85;
    else if (subNorm.includes(q)) score = 65;
    else if (kwNorm.includes(q)) score = 50;
    else if (tagNorm.includes(q)) score = 35;
    else if (tokens.length > 1 && tokens.every((tok) => combined.includes(tok))) {
      let tokenScore = 0;
      for (const tok of tokens) {
        if (labelNorm.includes(tok)) tokenScore += 22;
        else if (subNorm.includes(tok)) tokenScore += 14;
        else if (kwNorm.includes(tok)) tokenScore += 10;
        else if (tagNorm.includes(tok)) tokenScore += 6;
      }
      score = tokenScore;
    }

    if (score > 0) {
      if (item.id.startsWith('pref-') && labelNorm.includes(q)) score += 6;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item).slice(0, 24);
}
