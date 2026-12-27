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

function jumpToPreferenceSection(setActiveView: (v: ViewId) => void, sectionId: string) {
  setActiveView('preferences');
  window.setTimeout(() => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 60);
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
  const q = rawQuery.trim().toLowerCase();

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

  const prefSections: SearchableItem[] = [
    {
      id: 'pref-appearance',
      label: isAr ? 'إعدادات المظهر والألوان والخلفيات' : 'Appearance, Colors & Background Style',
      sub: isAr ? `${data.preferences.bgPresetName} · ${data.preferences.accentPresetName}` : `${data.preferences.bgPresetName} · ${data.preferences.accentPresetName}`,
      tag: isAr ? 'إعدادات' : 'Settings',
      icon: 'tune',
      keywords: 'appearance theme colors background style accent dark light font המظهر الألوان الخلفية',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-appearance'),
    },
    {
      id: 'pref-profile',
      label: isAr ? 'الملف الشخصي وأوقات العمل والتركيز' : 'Profile, Working Hours & Focus Targets',
      sub: isAr ? `الهدف اليومي: ${data.preferences.dailyFocusTarget}د` : `Daily target: ${data.preferences.dailyFocusTarget}m`,
      tag: isAr ? 'إعدادات' : 'Settings',
      icon: 'award',
      keywords: 'profile name goal working hours pomodoro targets الملف الهدف ساعات العمل',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-profile'),
    },
    {
      id: 'pref-alarms',
      label: isAr ? 'التنبيهات والأصوات والإشعارات' : 'Alarms, Sounds & Notifications',
      sub: isAr ? 'نغمات الانتهاء، الإرشاد الصوتي، وساعات الهدوء' : 'Alarm tones, voice cues & quiet hours',
      tag: isAr ? 'إعدادات' : 'Settings',
      icon: 'notifications',
      keywords: 'alarms notifications sounds quiet hours audio التنبيهات الإشعارات الأصوات',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-alarms'),
    },
    {
      id: 'pref-islamic',
      label: isAr ? 'إعدادات الصلاة والأذكار والمكتبة' : 'Prayer Calculation, Reminders & Islamic Library',
      sub: isAr ? `${data.preferences.city} · ${data.preferences.calculationMethod}` : `${data.preferences.city} · ${data.preferences.calculationMethod}`,
      tag: isAr ? 'إعدادات' : 'Settings',
      icon: 'mosque',
      keywords: 'islamic prayer athan azkar ayah duaa qibla city الصلوات الأذان الأذكار المدينة',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-islamic'),
    },
    {
      id: 'pref-window',
      label: isAr ? 'النافذة والاختصارات والتنقل' : 'Window Behavior & Screen Mode',
      sub: isAr ? 'شريط النظام، الإغلاق، وضع الشاشة' : 'System tray, close behavior & screen mode',
      tag: isAr ? 'إعدادات' : 'Settings',
      icon: 'fullscreen',
      keywords: 'window tray startup screen mode maximize fullscreen النافذة ملء الشاشة',
      action: () => jumpToPreferenceSection(setActiveView, 'pref-window'),
    },
    {
      id: 'pref-backup',
      label: isAr ? 'النسخ الاحتياطي والاستعادة' : 'Backup & Restore JSON',
      sub: isAr ? `آخر نسخة: ${data.preferences.lastBackupAt}` : `Last backup: ${data.preferences.lastBackupAt}`,
      tag: isAr ? 'إعدادات' : 'Settings',
      icon: 'download',
      keywords: 'backup export import restore json النسخ الاحتياطي تصدير استعادة',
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
    ...(data.preferences.islamicMode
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
      sub: isAr ? 'اختبار طابور الإشعارات العائمة دون تكدس' : 'Tests the single-slot floating popup queue',
      tag: isAr ? 'إجراء' : 'Action',
      icon: 'notifications_active',
      keywords: 'test notification alert popup إشعار تنبيه تجريبي',
      action: () => {
        void pushNotification(
          isAr ? 'اختبار إشعارات نظملي' : 'Nazmli Notification Test',
          isAr ? 'تعمل الإشعارات العائمة بتسلسل هادئ دون استخدام إشعارات النظام.' : 'Queued floating alerts are ready — one at a time, no OS toasts.',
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
  const habitRows: SearchableItem[] = data.habits.map((habit) => {
    const listName = listNameById.get(habit.listId) ?? '';
    const doneToday = habit.completedDates.includes(todayISO);
    const displayName = isAr ? habit.nameAr || habit.name : habit.name;
    return {
      id: `habit-${habit.id}`,
      label: displayName,
      sub: `${listName ? `${listName} · ` : ''}${doneToday ? (isAr ? 'منجزة اليوم' : 'Done today') : (isAr ? `${habit.targetPerWeek} مرات/أسبوع` : `${habit.targetPerWeek}/week target`)}`,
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

  const all = [...taskRows, ...habitRows, ...prayerRows, ...navItems, ...prefSections, ...actionItems, ...libraryRows];
  const scored: Array<{ item: SearchableItem; score: number }> = [];

  for (const item of all) {
    const labelLower = item.label.toLowerCase();
    const subLower = item.sub.toLowerCase();
    const kwLower = item.keywords.toLowerCase();

    let score = 0;
    if (labelLower === q) score = 100;
    else if (labelLower.startsWith(q)) score = 80;
    else if (labelLower.includes(q)) score = 60;
    else if (subLower.includes(q)) score = 40;
    else if (kwLower.includes(q)) score = 20;

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item).slice(0, 24);
}
