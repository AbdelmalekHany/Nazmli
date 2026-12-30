import type { Language } from '../types/nazmli';

export const TRANSLATIONS = {
  en: {
    searchPlaceholder: 'Search tasks, prayers, or ask Nazmli...',
    nav: {
      home: 'Home',
      today: 'Today',
      planner: 'Planner',
      tasks: 'Tasks',
      pomodoro: 'Focus',
      habits: 'Habits',
      analytics: 'Analytics',
      preferences: 'Preferences',
    },
    tasbih: {
      title: 'Tasbih',
      count: 'Count',
      reset: 'Reset tasbih counter',
    },
    quickAccess: {
      title: 'Quick Access',
      islamicMode: 'Islamic Mode',
      theme: 'Theme',
      dark: 'Dark',
      light: 'Light',
      notifications: 'Notifications',
    },
    askNazmli: 'Ask Nazmli',
    trayActive: 'Tray Active',
    prefs: {
      title: 'Preferences',
      subtitle: 'Customize appearance, reminders, prayer calculation, and local backups',
      resetDefaults: 'Reset to Defaults',
      tabs: {
        appearance: 'Appearance',
        profile: 'Profile & Goals',
        alarms: 'Alarms & Sound',
        islamic: 'Prayer & Azkar',
        window: 'Window & Tray',
        backup: 'Backup',
      },
      appearanceTitle: 'Appearance',
      appearanceDesc: 'Colors, background style, typography scale, and layout density',
      bgColor: 'Background color',
      accentColor: 'Accent color',
      secondaryColor: 'Secondary color',
      advancedColors: 'Advanced colors',
      secondaryAutoLabel: 'Auto (default)',
      secondaryAutoDesc: 'Automatically matches your active background & accent theme',
      bgStyle: 'Background style',
      custom: 'Custom',
      stylesCount: '10 styles',
      styles: {
        geometric: 'Geometric',
        'moving-glow': 'Moving Glow',
        'soft-glow': 'Soft Glow',
        dots: 'Dots',
        grid: 'Fine Grid',
        waves: 'Silk Waves',
        constellation: 'Starfield',
        lattice: 'Lattice',
        rings: 'Celestial Rings',
        plain: 'Plain',
      },
      patternIntensity: 'Pattern intensity',
      textSize: 'Text size',
      cornerRoundness: 'Corner roundness',
      sidebarDefault: 'Sidebar default',
      profileTitle: 'Profile & Goals',
      profileDesc: 'Greetings, weekly task targets, focus goals, and calendar start day',
      yourName: 'Your name',
      weeklyGoal: 'Weekly goal (tasks)',
      dailyFocusTarget: 'Daily focus target (min)',
      weekStartsOn: 'Week starts on',
      alarmsTitle: 'Alarms & Sound',
      alarmsDesc: 'Task start alerts, evening review timing, focus timer automation, and alarm tone',
      remindTaskStart: 'Remind me when a task starts',
      eveningReview: 'Evening review prompt',
      autoStartBreaks: 'Auto-start breaks after focus',
      alarmTone: 'Alarm tone',
      length: 'Length',
      preview: 'Preview',
      islamicTitle: 'Prayer & Reminders',
      islamicDesc: 'Ayah & azkar cadences, quiet hours, adhan audio, and prayer calculation',
      ayahEvery: 'Ayah every',
      azkarEvery: 'Azkar every',
      duaaEvery: 'Duaa every',
      customInterval: 'Custom interval',
      minutesUnit: 'min',
      hoursUnit: 'hours',
      contentMode: 'Content',
      displayBoth: 'Arabic + English',
      displayArabic: 'Arabic only',
      displayTranslation: 'Translation only',
      orderMode: 'Order',
      orderRandom: 'Random',
      orderSequential: 'In order',
      azkarAfterPrayers: 'Also send Azkar 10 min after each prayer',
      azkarCategoryFilter: 'Collection',
      filterAll: 'All',
      filterMorning: 'Morning',
      filterEvening: 'Evening',
      filterDaily: 'Daily',
      filterQuranic: 'Quranic',
      filterProphetic: 'Prophetic',
      customLibraryTitle: 'Islamic Library',
      customLibraryDesc: 'Browse built-in verses, remembrances, supplications, and Tasbih phrases — or add your own',
      voiceCuesTitle: 'Sound Cues',
      voiceCuesDesc: 'Crisp harmonic tones on key toggles only (no spoken lines, no ambient loops)',
      voiceCuesEnable: 'Enable signature sound cues',
      voiceVolume: 'Cue volume',
      voiceSelect: 'Sound style',
      voiceAuto: 'Crystal Emerald',
      voiceOnPomodoro: 'Focus start, pause & finish',
      voiceOnTaskDone: 'Task completed',
      voiceOnTasbih: 'Tasbih cycle completed',
      testReminder: 'Test',
      quietHours: 'Quiet hours (no ayah or azkar)',
      pauseDuringFocus: 'Pause notifications during focus sessions',
      showTasbih: 'Show Tasbih button in sidebar',
      showTasbihDesc: 'Display the quick Tasbih counter widget, collapsed dial, and T shortcut',
      prayerSound: 'Prayer time sound',
      chooseFile: 'Choose file',
      prePrayerReminder: 'Pre-prayer reminder',
      city: 'City',
      calcMethod: 'Calculation method',
      asrMethod: 'Asr method',
      windowTitle: 'Window & Tray',
      windowDesc: 'Keeping Nazmli in the tray ensures prayer times and task alarms still arrive',
      screenMode: 'Screen mode',
      onClose: 'When closing window',
      launchStartup: 'Launch Nazmli on Windows startup',
      launchStartupSub: 'Opens Nazmli automatically when you sign in to Windows',
      showTaskCount: 'Show pending task count on taskbar',
      backupTitle: 'Backup & Restore',
      backupDesc: 'Export or restore your tasks, habits, and XP history as JSON',
      lastBackup: 'Last backup',
      autoWeekly: 'Auto-save weekly local backup',
      saveFile: 'Save Backup File',
      copyBackup: 'Copy Backup',
      restoreFile: 'Restore from File',
      pasteJson: 'Paste JSON',
    },
  },
  ar: {
    searchPlaceholder: 'ابحث في المهام، الصلوات، أو اسأل نظملي...',
    nav: {
      home: 'الرئيسية',
      today: 'اليوم',
      planner: 'المخطط',
      tasks: 'المهام',
      pomodoro: 'التركيز',
      habits: 'العادات',
      analytics: 'التحليلات',
      preferences: 'الإعدادات',
    },
    tasbih: {
      title: 'التسبيح',
      count: 'تسبيح',
      reset: 'إعادة العداد',
    },
    quickAccess: {
      title: 'وصول سريع',
      islamicMode: 'الوضع الإسلامي',
      theme: 'المظهر',
      dark: 'داكن',
      light: 'فاتح',
      notifications: 'الإشعارات',
    },
    askNazmli: 'اسأل نظملي',
    trayActive: 'في شريط النظام',
    prefs: {
      title: 'الإعدادات',
      subtitle: 'خصّص المظهر والتنبيهات وحساب مواقيت الصلاة والنسخ الاحتياطي المحلي',
      resetDefaults: 'استعادة الافتراضي',
      tabs: {
        appearance: 'المظهر',
        profile: 'الملف والأهداف',
        alarms: 'التنبيهات والأصوات',
        islamic: 'الصلاة والأذكار',
        window: 'النافذة والشريط',
        backup: 'النسخ الاحتياطي',
      },
      appearanceTitle: 'المظهر',
      appearanceDesc: 'الألوان ونمط الخلفية وحجم الخط وكثافة التخطيط',
      bgColor: 'لون الخلفية',
      accentColor: 'اللون المميز',
      secondaryColor: 'اللون الثانوي',
      advancedColors: 'ألوان متقدمة',
      secondaryAutoLabel: 'تلقائي (الافتراضي)',
      secondaryAutoDesc: 'يتناسق تلقائياً مع لون الخلفية واللون المميز الحالي',
      bgStyle: 'نمط الخلفية',
      custom: 'مخصص',
      stylesCount: '١٠ أنماط',
      styles: {
        geometric: 'هندسي',
        'moving-glow': 'توهج متحرك',
        'soft-glow': 'توهج هادئ',
        dots: 'نقاط',
        grid: 'شبكة دقيقة',
        waves: 'أمواج هادئة',
        constellation: 'سماء النجوم',
        lattice: 'مشربية',
        rings: 'حلقات سماوية',
        plain: 'بسيط',
      },
      patternIntensity: 'كثافة النمط',
      textSize: 'حجم النص',
      cornerRoundness: 'استدارة الزوايا',
      sidebarDefault: 'القائمة الجانبية',
      profileTitle: 'الملف والأهداف',
      profileDesc: 'التحية وأهداف المهام الأسبوعية والتركيز اليومي وبداية الأسبوع',
      yourName: 'اسمك',
      weeklyGoal: 'الهدف الأسبوعي (مهام)',
      dailyFocusTarget: 'هدف التركيز اليومي (د)',
      weekStartsOn: 'يبدأ الأسبوع في',
      alarmsTitle: 'التنبيهات والأصوات',
      alarmsDesc: 'تنبيه بداية المهمة ومراجعة المساء ومؤقت التركيز ونغمة المنبه',
      remindTaskStart: 'تذكيري عند بداية المهمة',
      eveningReview: 'مراجعة المساء',
      autoStartBreaks: 'بدء الاستراحة تلقائياً بعد التركيز',
      alarmTone: 'نغمة التنبيه',
      length: 'المدة',
      preview: 'معاينة',
      islamicTitle: 'الصلاة والتذكيرات',
      islamicDesc: 'تكرار الآيات والأذكار وساعات الهدوء وصوت الأذان وحساب المواقيت',
      ayahEvery: 'آية كل',
      azkarEvery: 'أذكار كل',
      duaaEvery: 'دعاء كل',
      customInterval: 'فترة مخصصة',
      minutesUnit: 'دقيقة',
      hoursUnit: 'ساعات',
      contentMode: 'المحتوى',
      displayBoth: 'عربي + ترجمة',
      displayArabic: 'عربي فقط',
      displayTranslation: 'الترجمة فقط',
      orderMode: 'الترتيب',
      orderRandom: 'عشوائي',
      orderSequential: 'بالترتيب',
      azkarAfterPrayers: 'إرسال أذكار أيضاً بعد كل صلاة بـ ١٠ دقائق',
      azkarCategoryFilter: 'المجموعة',
      filterAll: 'الكل',
      filterMorning: 'الصباح',
      filterEvening: 'المساء',
      filterDaily: 'يومي',
      filterQuranic: 'قرآني',
      filterProphetic: 'نبوي',
      customLibraryTitle: 'المكتبة الإسلامية',
      customLibraryDesc: 'تصفح الآيات والأذكار والأدعية وعبارات التسبيح الجاهزة — أو أضف إضافاتك الخاصة',
      voiceCuesTitle: 'نغمات الإشعارات',
      voiceCuesDesc: 'نغمات موسيقية قصيرة عند الأفعال المهمة فقط (بدون كلام منطوق أو صوت خلفية)',
      voiceCuesEnable: 'تفعيل النغمات المميزة',
      voiceVolume: 'مستوى الصوت',
      voiceSelect: 'طابع النغمة',
      voiceAuto: 'زمرد بلوري',
      voiceOnPomodoro: 'بدء وإيقاف وانتهاء التركيز',
      voiceOnTaskDone: 'إكمال مهمة',
      voiceOnTasbih: 'اكتمال دورة التسبيح',
      testReminder: 'تجربة',
      quietHours: 'ساعات الهدوء (بدون آيات أو أذكار)',
      pauseDuringFocus: 'إيقاف الإشعارات أثناء جلسات التركيز',
      showTasbih: 'إظهار زر التسبيح في القائمة الجانبية',
      showTasbihDesc: 'عرض عدّاد التسبيح السريع والزر المصغّر واختصار T',
      prayerSound: 'صوت الأذان',
      chooseFile: 'اختر ملفاً',
      prePrayerReminder: 'التذكير قبل الصلاة',
      city: 'المدينة',
      calcMethod: 'طريقة الحساب',
      asrMethod: 'مذهب العصر',
      windowTitle: 'النافذة وشريط النظام',
      windowDesc: 'إبقاء نظملي في شريط النظام يضمن وصول مواقيت الصلاة وتنبيهات المهام',
      screenMode: 'وضع الشاشة',
      onClose: 'عند إغلاق النافذة',
      launchStartup: 'تشغيل نظملي عند بدء ويندوز',
      launchStartupSub: 'يفتح نظملي تلقائياً عند تسجيل الدخول إلى ويندوز',
      showTaskCount: 'إظهار عدد المهام المتبقية في شريط المهام',
      backupTitle: 'النسخ والاستعادة',
      backupDesc: 'تصدير أو استعادة المهام والعادات وسجل النقاط بصيغة JSON',
      lastBackup: 'آخر نسخة',
      autoWeekly: 'حفظ نسخة احتياطية أسبوعياً تلقائياً',
      saveFile: 'حفظ ملف النسخة',
      copyBackup: 'نسخ البيانات',
      restoreFile: 'استعادة من ملف',
      pasteJson: 'لصق JSON',
    },
  },
} as const;

export function getT(lang: Language) {
  return TRANSLATIONS[lang];
}

export function localizeCategory(cat: string, isAr: boolean): string {
  if (!isAr) return cat.charAt(0).toUpperCase() + cat.slice(1);
  switch (cat) {
    case 'work':
      return 'عمل';
    case 'personal':
      return 'شخصي';
    case 'spiritual':
      return 'إيماني';
    case 'study':
      return 'دراسة';
    default:
      return cat;
  }
}

export function localizePriority(p: string, isAr: boolean): string {
  if (!isAr) return p.charAt(0).toUpperCase() + p.slice(1);
  switch (p) {
    case 'high':
      return 'عالية';
    case 'medium':
      return 'متوسطة';
    case 'low':
      return 'منخفضة';
    default:
      return p;
  }
}

export function localizeRepeat(r: string | undefined, isAr: boolean): string {
  if (!r || r === 'none') return isAr ? 'بدون' : 'None';
  if (!isAr) return r.charAt(0).toUpperCase() + r.slice(1);
  switch (r) {
    case 'daily':
      return 'يومياً';
    case 'weekdays':
      return 'أيام العمل';
    case 'weekly':
      return 'أسبوعياً';
    default:
      return r;
  }
}

export function localizePrayerName(key: string, isAr: boolean): string {
  if (!isAr) {
    return key.charAt(0).toUpperCase() + key.slice(1);
  }
  switch (key) {
    case 'fajr':
      return 'الفجر';
    case 'sunrise':
      return 'الشروق';
    case 'dhuhr':
      return 'الظهر';
    case 'asr':
      return 'العصر';
    case 'maghrib':
      return 'المغرب';
    case 'isha':
      return 'العشاء';
    default:
      return key;
  }
}
