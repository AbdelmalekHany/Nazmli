import type { TaskCategory } from '../types/nazmli';

export type HabitPresetGroupId = 'islamic' | 'morning' | 'general';

export interface HabitPreset {
  id: string;
  group: HabitPresetGroupId;
  name: string;
  nameAr: string;
  targetPerWeek: number;
  category: TaskCategory;
  spiritual?: boolean;
}

export interface HabitPresetGroup {
  id: HabitPresetGroupId;
  labelEn: string;
  labelAr: string;
  spiritual?: boolean;
}

export const HABIT_PRESET_GROUPS: HabitPresetGroup[] = [
  { id: 'islamic', labelEn: 'Islamic', labelAr: 'إسلامية', spiritual: true },
  { id: 'morning', labelEn: 'Morning', labelAr: 'صباحية' },
  { id: 'general', labelEn: 'General', labelAr: 'عامة' },
];

export const HABIT_PRESETS: HabitPreset[] = [
  // Islamic presets
  {
    id: 'isl-fajr',
    group: 'islamic',
    name: 'Fajr Prayer on Time',
    nameAr: 'صلاة الفجر في وقتها',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-quran-page',
    group: 'islamic',
    name: 'Read 1 Page of Quran',
    nameAr: 'قراءة صفحة من القرآن',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-morning-adhkar',
    group: 'islamic',
    name: 'Morning Adhkar',
    nameAr: 'أذكار الصباح',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-evening-adhkar',
    group: 'islamic',
    name: 'Evening Adhkar',
    nameAr: 'أذكار المساء',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-istighfar',
    group: 'islamic',
    name: 'Istighfar (100×)',
    nameAr: 'الاستغفار ١٠٠ مرة',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-salawat',
    group: 'islamic',
    name: 'Salawat on the Prophet',
    nameAr: 'الصلاة على النبي ﷺ',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-duha',
    group: 'islamic',
    name: 'Duha Prayer',
    nameAr: 'صلاة الضحى',
    targetPerWeek: 5,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-mulk',
    group: 'islamic',
    name: 'Surah Al-Mulk before Sleep',
    nameAr: 'سورة الملك قبل النوم',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-witr',
    group: 'islamic',
    name: 'Witr Prayer',
    nameAr: 'صلاة الوتر',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-duaa',
    group: 'islamic',
    name: 'Daily Duaa',
    nameAr: 'دعاء يومي',
    targetPerWeek: 7,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-fast',
    group: 'islamic',
    name: 'Monday & Thursday Fast',
    nameAr: 'صيام الاثنين والخميس',
    targetPerWeek: 2,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-kahf',
    group: 'islamic',
    name: 'Surah Al-Kahf (Friday)',
    nameAr: 'سورة الكهف يوم الجمعة',
    targetPerWeek: 1,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-sadaqah',
    group: 'islamic',
    name: 'Give Charity',
    nameAr: 'صدقة',
    targetPerWeek: 1,
    category: 'spiritual',
    spiritual: true,
  },
  {
    id: 'isl-tafsir',
    group: 'islamic',
    name: 'Tafsir / Reflection',
    nameAr: 'تدبر وتفسير',
    targetPerWeek: 3,
    category: 'spiritual',
    spiritual: true,
  },

  // Morning presets
  {
    id: 'mor-water',
    group: 'morning',
    name: 'Drink Water After Waking',
    nameAr: 'شرب الماء عند الاستيقاظ',
    targetPerWeek: 7,
    category: 'personal',
  },
  {
    id: 'mor-stretch',
    group: 'morning',
    name: 'Stretch for 10 Min',
    nameAr: 'تمارين تمدد لمدة ١٠ دقائق',
    targetPerWeek: 6,
    category: 'personal',
  },
  {
    id: 'mor-plan',
    group: 'morning',
    name: 'Plan Top 3 Tasks',
    nameAr: 'تحديد أهم ٣ مهام',
    targetPerWeek: 6,
    category: 'work',
  },
  {
    id: 'mor-nophone',
    group: 'morning',
    name: 'No Phone First 20 Min',
    nameAr: 'ترك الهاتف أول ٢٠ دقيقة',
    targetPerWeek: 7,
    category: 'personal',
  },
  {
    id: 'mor-bed',
    group: 'morning',
    name: 'Make Your Bed',
    nameAr: 'ترتيب السرير',
    targetPerWeek: 7,
    category: 'personal',
  },
  {
    id: 'mor-breakfast',
    group: 'morning',
    name: 'Healthy Breakfast',
    nameAr: 'فطور صحي',
    targetPerWeek: 7,
    category: 'personal',
  },

  // General presets
  {
    id: 'gen-read',
    group: 'general',
    name: 'Read 20 Minutes',
    nameAr: 'القراءة لمدة ٢٠ دقيقة',
    targetPerWeek: 7,
    category: 'study',
  },
  {
    id: 'gen-walk',
    group: 'general',
    name: 'Walk 30 Minutes',
    nameAr: 'المشي لمدة ٣٠ دقيقة',
    targetPerWeek: 5,
    category: 'personal',
  },
  {
    id: 'gen-deepwork',
    group: 'general',
    name: 'Deep Work Session',
    nameAr: 'جلسة عمل عميق',
    targetPerWeek: 5,
    category: 'work',
  },
  {
    id: 'gen-journal',
    group: 'general',
    name: 'Daily Journal',
    nameAr: 'تدوين يومي',
    targetPerWeek: 5,
    category: 'personal',
  },
  {
    id: 'gen-water',
    group: 'general',
    name: 'Drink 8 Glasses of Water',
    nameAr: 'شرب ٨ أكواب ماء',
    targetPerWeek: 7,
    category: 'personal',
  },
  {
    id: 'gen-sleep',
    group: 'general',
    name: 'Sleep Before Midnight',
    nameAr: 'النوم قبل منتصف الليل',
    targetPerWeek: 6,
    category: 'personal',
  },
  {
    id: 'gen-screens',
    group: 'general',
    name: 'Screen-Free Hour Before Bed',
    nameAr: 'ساعة بدون شاشات قبل النوم',
    targetPerWeek: 5,
    category: 'personal',
  },
];
