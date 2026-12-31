import type {
  AppDataState,
  AyahItem,
  AzkarItem,
  Cadence,
  CityPreset,
  DhikrPhrase,
  DuaaItem,
  HabitList,
  Language,
  PreferencesState,
} from '../types/nazmli';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDateISO(offsetDays: number): string {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const BG_PRESETS = [
  { name: 'Velvet Forest', nameAr: 'غابة مخملية', hex: '#071310', mode: 'dark' as const },
  { name: 'Midnight Slate', nameAr: 'رمادي ليلي', hex: '#0D121A', mode: 'dark' as const },
  { name: 'Deep Charcoal', nameAr: 'فحمي عميق', hex: '#111113', mode: 'dark' as const },
  { name: 'Pine Dusk', nameAr: 'أخضر داكن', hex: '#0D1A18', mode: 'dark' as const },
  { name: 'Ocean Abyss', nameAr: 'أزرق داكن', hex: '#08141E', mode: 'dark' as const },
  { name: 'Obsidian Plum', nameAr: 'برقوقي داكن', hex: '#15101C', mode: 'dark' as const },
  { name: 'Warm Espresso', nameAr: 'بني دافئ', hex: '#18120E', mode: 'dark' as const },
  { name: 'Warm Parchment', nameAr: 'بيج دافئ', hex: '#F5F1E8', mode: 'light' as const },
  { name: 'Soft Mint', nameAr: 'نعناعي هادئ', hex: '#F2F9F6', mode: 'light' as const },
  { name: 'Cool Mist', nameAr: 'رمادي فاتح', hex: '#F1F5F9', mode: 'light' as const },
  { name: 'Rose Cloud', nameAr: 'وردي هادئ', hex: '#FBF2F4', mode: 'light' as const },
  { name: 'Crisp Ivory', nameAr: 'عاجي صافي', hex: '#FAF8F3', mode: 'light' as const },
];

export const ACCENT_PRESETS = [
  { name: 'Emerald', nameAr: 'زمردي', hex: '#36CE8F' },
  { name: 'Warm Gold', nameAr: 'ذهبي دافئ', hex: '#E6C37A' },
  { name: 'Sky Teal', nameAr: 'أزرق سماوي', hex: '#4ABCE8' },
  { name: 'Coral Rose', nameAr: 'وردي مرجاني', hex: '#F08397' },
  { name: 'Soft Lavender', nameAr: 'لافندر هادئ', hex: '#B297F5' },
  { name: 'Jade Mint', nameAr: 'يشم نعناعي', hex: '#28C0A8' },
  { name: 'Ocean Blue', nameAr: 'أزرق محيطي', hex: '#4E9AF1' },
  { name: 'Royal Indigo', nameAr: 'نيلي ملكي', hex: '#7C8CF8' },
  { name: 'Amber Flame', nameAr: 'كهرمان دافئ', hex: '#F0A854' },
  { name: 'Sunset Coral', nameAr: 'مرجان غروب', hex: '#F28473' },
  { name: 'Berry Rose', nameAr: 'توت وردي', hex: '#E86F9A' },
  { name: 'Olive Sage', nameAr: 'زيتوني هادئ', hex: '#8FBC68' },
];

export const SECONDARY_PRESETS = [
  { name: 'Warm Gold', nameAr: 'ذهبي دافئ', hex: '#E6C37A' },
  { name: 'Emerald', nameAr: 'زمردي', hex: '#36CE8F' },
  { name: 'Sky Teal', nameAr: 'أزرق سماوي', hex: '#4ABCE8' },
  { name: 'Indigo', nameAr: 'نيلي', hex: '#97A3F8' },
  { name: 'Aqua Teal', nameAr: 'فيروزي', hex: '#54D1BE' },
  { name: 'Soft Lavender', nameAr: 'لافندر هادئ', hex: '#B297F5' },
  { name: 'Coral Rose', nameAr: 'وردي مرجاني', hex: '#F08397' },
  { name: 'Amber Copper', nameAr: 'نحاسي دافئ', hex: '#E29A5C' },
  { name: 'Sage Mist', nameAr: 'مريمية هادئة', hex: '#7FC3A2' },
  { name: 'Orchid Dusk', nameAr: 'أوركيد هادئ', hex: '#C798F7' },
];

export const CITY_COORDS: Record<
  Exclude<CityPreset, 'custom'>,
  { label: string; shortLabel: string; labelAr: string; lat: number; lng: number; tz: number }
> = {
  cairo: { label: 'Cairo, Egypt', shortLabel: 'Cairo, EG', labelAr: 'القاهرة، مصر', lat: 30.0444, lng: 31.2357, tz: 2 },
  riyadh: { label: 'Riyadh, KSA', shortLabel: 'Riyadh, SA', labelAr: 'الرياض، السعودية', lat: 24.7136, lng: 46.6753, tz: 3 },
  dubai: { label: 'Dubai, UAE', shortLabel: 'Dubai, AE', labelAr: 'دبي، الإمارات', lat: 25.2048, lng: 55.2708, tz: 4 },
  london: { label: 'London, UK', shortLabel: 'London, UK', labelAr: 'لندن، بريطانيا', lat: 51.5072, lng: -0.1276, tz: 0 },
  'new-york': { label: 'New York, USA', shortLabel: 'New York, US', labelAr: 'نيويورك، أمريكا', lat: 40.7128, lng: -74.006, tz: -5 },
};

export function getWeekStartISO(dateISO?: string): string {
  const d = dateISO ? new Date(`${dateISO}T12:00:00`) : new Date();
  const day = d.getDay(); // 0=Sun..6=Sat
  const diffToMon = (day + 6) % 7;
  d.setDate(d.getDate() - diffToMon);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dayNum = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dayNum}`;
}

export const TASBIH_PHRASES: DhikrPhrase[] = [
  { id: 'dhikr-subhan', ar: 'سُبْحَانَ اللَّهِ', en: 'SubhanAllah', meaning: 'Glory be to Allah' },
  { id: 'dhikr-hamd', ar: 'الْحَمْدُ لِلَّهِ', en: 'Alhamdulillah', meaning: 'All praise is due to Allah' },
  { id: 'dhikr-akbar', ar: 'اللَّهُ أَكْبَرُ', en: 'Allahu Akbar', meaning: 'Allah is the Greatest' },
  { id: 'dhikr-tahlil', ar: 'لَا إِلَٰهَ إِلَّا اللَّهُ', en: 'La ilaha illallah', meaning: 'There is no deity worthy of worship except Allah' },
  { id: 'dhikr-istighfar', ar: 'أَسْتَغْفِرُ اللَّهَ', en: 'Astaghfirullah', meaning: 'I seek forgiveness from Allah' },
  { id: 'dhikr-subhan-bihamdih', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', en: 'SubhanAllahi wa bihamdihi', meaning: 'Glory and praise be to Allah' },
  { id: 'dhikr-subhan-azim', ar: 'سُبْحَانَ اللَّهِ الْعَظِيمِ', en: 'SubhanAllahil-Azim', meaning: 'Glory be to Allah the Supreme' },
  { id: 'dhikr-hawqala', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', en: 'La hawla wa la quwwata illa billah', meaning: 'There is no power nor strength except through Allah' },
  { id: 'dhikr-salawat', ar: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ', en: "Allahumma salli 'ala Muhammad", meaning: 'O Allah, send blessings upon Muhammad' },
  { id: 'dhikr-hasbuna', ar: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ', en: "Hasbunallahu wa ni'mal-wakeel", meaning: 'Allah is sufficient for us, and the best Disposer of affairs' },
  { id: 'dhikr-yunus', ar: 'لَا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ', en: 'La ilaha illa anta subhanaka', meaning: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers' },
  { id: 'dhikr-alhamdulillah-daiman', ar: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', en: 'Alhamdulillahi Rabbil-Alamin', meaning: 'All praise is due to Allah, Lord of the worlds' },
];

export const CURATED_AYAT: AyahItem[] = [
  {
    id: 'ayah-94-6',
    arabic: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    translation: 'Indeed, with hardship comes ease.',
    ref: 'Surah Ash-Sharh 94:6',
    refAr: 'سورة الشرح ٩٤:٦',
  },
  {
    id: 'ayah-2-152',
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    translation: 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
    ref: 'Surah Al-Baqarah 2:152',
    refAr: 'سورة البقرة ٢:١٥٢',
  },
  {
    id: 'ayah-65-3',
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    translation: 'And whoever relies upon Allah — then He is sufficient for him.',
    ref: 'Surah At-Talaq 65:3',
    refAr: 'سورة الطلاق ٦٥:٣',
  },
  {
    id: 'ayah-20-25',
    arabic: 'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي',
    translation: 'My Lord, expand for me my breast and ease for me my task.',
    ref: 'Surah Taha 20:25–26',
    refAr: 'سورة طه ٢٠:٢٥-٢٦',
  },
  {
    id: 'ayah-13-28',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    translation: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    ref: 'Surah Ar-Ra’d 13:28',
    refAr: 'سورة الرعد ١٣:٢٨',
  },
  {
    id: 'ayah-2-286',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    translation: 'Allah does not charge a soul except with that within its capacity.',
    ref: 'Surah Al-Baqarah 2:286',
    refAr: 'سورة البقرة ٢:٢٨٦',
  },
  {
    id: 'ayah-39-53',
    arabic: 'لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا',
    translation: 'Do not despair of the mercy of Allah. Indeed, Allah forgives all sins.',
    ref: 'Surah Az-Zumar 39:53',
    refAr: 'سورة الزمر ٣٩:٥٣',
  },
  {
    id: 'ayah-93-3',
    arabic: 'مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ',
    translation: 'Your Lord has not taken leave of you, nor has He detested you.',
    ref: 'Surah Ad-Duha 93:3',
    refAr: 'سورة الضحى ٩٣:٣',
  },
  {
    id: 'ayah-93-5',
    arabic: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ',
    translation: 'And your Lord is going to give you, and you will be satisfied.',
    ref: 'Surah Ad-Duha 93:5',
    refAr: 'سورة الضحى ٩٣:٥',
  },
  {
    id: 'ayah-2-153',
    arabic: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
    translation: 'O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.',
    ref: 'Surah Al-Baqarah 2:153',
    refAr: 'سورة البقرة ٢:١٥٣',
  },
  {
    id: 'ayah-65-2',
    arabic: 'وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ',
    translation: 'Whoever fears Allah — He will make for him a way out and provide for him from where he does not expect.',
    ref: 'Surah At-Talaq 65:2–3',
    refAr: 'سورة الطلاق ٦٥:٢-٣',
  },
  {
    id: 'ayah-3-139',
    arabic: 'وَلَا تَهِنُوا وَلَا تَحْزَنُوا وَأَنتُمُ الْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ',
    translation: 'So do not weaken and do not grieve, and you will be superior if you are true believers.',
    ref: 'Surah Ali ‘Imran 3:139',
    refAr: 'سورة آل عمران ٣:١٣٩',
  },
  {
    id: 'ayah-14-7',
    arabic: 'لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ',
    translation: 'If you are grateful, I will surely increase you in favor.',
    ref: 'Surah Ibrahim 14:7',
    refAr: 'سورة إبراهيم ١٤:٧',
  },
  {
    id: 'ayah-57-4',
    arabic: 'وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ',
    translation: 'And He is with you wherever you are.',
    ref: 'Surah Al-Hadid 57:4',
    refAr: 'سورة الحديد ٥٧:٤',
  },
  {
    id: 'ayah-2-186',
    arabic: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ',
    translation: 'And when My servants ask you concerning Me — indeed I am near. I respond to the invocation of the supplicant when he calls upon Me.',
    ref: 'Surah Al-Baqarah 2:186',
    refAr: 'سورة البقرة ٢:١٨٦',
  },
  {
    id: 'ayah-40-60',
    arabic: 'وَقَالَ رَبُّكُمُ ادْعُونِي أَسْتَجِبْ لَكُمْ',
    translation: 'And your Lord says, “Call upon Me; I will respond to you.”',
    ref: 'Surah Ghafir 40:60',
    refAr: 'سورة غافر ٤٠:٦٠',
  },
  {
    id: 'ayah-3-159',
    arabic: 'فَإِذَا عَزَمْتَ فَتَوَكَّلْ عَلَى اللَّهِ إِنَّ اللَّهَ يُحِبُّ الْمُتَوَكِّلِينَ',
    translation: 'And when you have decided, then rely upon Allah. Indeed, Allah loves those who rely upon Him.',
    ref: 'Surah Ali ‘Imran 3:159',
    refAr: 'سورة آل عمران ٣:١٥٩',
  },
  {
    id: 'ayah-99-7',
    arabic: 'فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ',
    translation: 'So whoever does an atom’s weight of good will see it.',
    ref: 'Surah Az-Zalzalah 99:7',
    refAr: 'سورة الزلزلة ٩٩:٧',
  },
  {
    id: 'ayah-53-39',
    arabic: 'وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ',
    translation: 'And that there is not for man except that good for which he strives.',
    ref: 'Surah An-Najm 53:39',
    refAr: 'سورة النجم ٥٣:٣٩',
  },
  {
    id: 'ayah-28-24',
    arabic: 'رَبِّ إِنِّي لِمَا أَنزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ',
    translation: 'My Lord, indeed I am, for whatever good You would send down to me, in need.',
    ref: 'Surah Al-Qasas 28:24',
    refAr: 'سورة القصص ٢٨:٢٤',
  },
];

export const CURATED_AZKAR: AzkarItem[] = [
  // Morning (6)
  {
    id: 'azkar-subhan',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    translation: 'Glory be to Allah and praise Him; Glory be to Allah the Almighty.',
    ref: 'Morning & Evening Azkar',
    refAr: 'أذكار الصباح والمساء',
    category: 'morning',
  },
  {
    id: 'azkar-hayy',
    arabic: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَىٰ نَفْسِي طَرْفَةَ عَيْنٍ',
    translation: 'O Ever-Living, O Sustainer, in Your mercy I seek relief; rectify all my affairs and do not leave me to myself even for the blink of an eye.',
    ref: 'Morning Azkar',
    refAr: 'أذكار الصباح',
    category: 'morning',
  },
  {
    id: 'azkar-asbahna',
    arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    translation: 'We have reached the morning and at this very time all sovereignty belongs to Allah, and all praise is for Allah.',
    ref: 'Morning Azkar',
    refAr: 'أذكار الصباح',
    category: 'morning',
  },
  {
    id: 'azkar-bismillah-morning',
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    translation: 'In the name of Allah, with whose name nothing can harm on earth or in heaven; He is the All-Hearing, the All-Knowing.',
    ref: 'Morning & Evening (×3)',
    refAr: 'أذكار الصباح والمساء (٣ مرات)',
    category: 'morning',
  },
  {
    id: 'azkar-raditu-morning',
    arabic: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا',
    translation: 'I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad ﷺ as my Prophet.',
    ref: 'Morning & Evening (×3)',
    refAr: 'أذكار الصباح والمساء (٣ مرات)',
    category: 'morning',
  },
  {
    id: 'azkar-bika-asbahna',
    arabic: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',
    translation: 'O Allah, by You we enter the morning and the evening, by You we live and die, and to You is the resurrection.',
    ref: 'Morning Azkar',
    refAr: 'أذكار الصباح',
    category: 'morning',
  },
  // Evening (6)
  {
    id: 'azkar-hasbi',
    arabic: 'حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
    translation: 'Allah is sufficient for me; there is no deity except Him. Upon Him I rely, and He is the Lord of the Mighty Throne.',
    ref: 'Evening Azkar (×7)',
    refAr: 'أذكار المساء (٧ مرات)',
    category: 'evening',
  },
  {
    id: 'azkar-amsayna',
    arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    translation: 'We have reached the evening and at this very time all sovereignty belongs to Allah, and all praise is for Allah.',
    ref: 'Evening Azkar',
    refAr: 'أذكار المساء',
    category: 'evening',
  },
  {
    id: 'azkar-bika-amsayna',
    arabic: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ',
    translation: 'O Allah, by You we enter the evening and the morning, by You we live and die, and to You is the final return.',
    ref: 'Evening Azkar',
    refAr: 'أذكار المساء',
    category: 'evening',
  },
  {
    id: 'azkar-audhu-kalimat',
    arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    translation: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
    ref: 'Evening Azkar (×3)',
    refAr: 'أذكار المساء (٣ مرات)',
    category: 'evening',
  },
  {
    id: 'azkar-sayyid-istighfar',
    arabic: 'اللَّهُمَّ أَنتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنبِي فَاغْفِرْ لِي',
    translation: 'O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant; forgive me.',
    ref: 'Master Supplication for Forgiveness',
    refAr: 'سيد الاستغفار',
    category: 'evening',
  },
  {
    id: 'azkar-afiyah-evening',
    arabic: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَٰهَ إِلَّا أَنتَ',
    translation: 'O Allah, grant me health in my body, my hearing, and my sight. There is no deity except You.',
    ref: 'Morning & Evening (×3)',
    refAr: 'أذكار الصباح والمساء (٣ مرات)',
    category: 'evening',
  },
  // Daily (6)
  {
    id: 'azkar-ainni',
    arabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
    translation: 'O Allah, help me to remember You, thank You, and worship You in the best manner.',
    ref: 'After Prayer & Daily Remembrance',
    refAr: 'بعد الصلاة وذكر يومي',
    category: 'daily',
  },
  {
    id: 'azkar-baqiyat',
    arabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَٰهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
    translation: 'Glory be to Allah, praise be to Allah, there is no deity except Allah, and Allah is the Greatest.',
    ref: 'Enduring Good Deeds',
    refAr: 'الباقيات الصالحات',
    category: 'daily',
  },
  {
    id: 'azkar-tahlil-100',
    arabic: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    translation: 'None has the right to be worshipped but Allah alone, with no partner; to Him belongs all dominion and praise, and He has power over all things.',
    ref: 'Daily Remembrance',
    refAr: 'ذكر يومي عظيم',
    category: 'daily',
  },
  {
    id: 'azkar-astaghfir-azim',
    arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ وَأَتُوبُ إِلَيْهِ',
    translation: 'I seek the forgiveness of Allah the Almighty, besides whom there is no deity, the Ever-Living, the Sustainer, and I repent to Him.',
    ref: 'Seeking Forgiveness',
    refAr: 'الاستغفار اليومي',
    category: 'daily',
  },
  {
    id: 'azkar-hawqala-treasure',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
    translation: 'There is no power and no strength except through Allah, the Most High, the Most Great.',
    ref: 'A Treasure of Paradise',
    refAr: 'كنز من كنوز الجنة',
    category: 'daily',
  },
  {
    id: 'azkar-subhan-khalaq',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
    translation: 'Glory and praise be to Allah, by the number of His creation, His pleasure, the weight of His Throne, and the ink of His words.',
    ref: 'Multiplied Remembrance (×3)',
    refAr: 'ذكر مضاعف الأجر (٣ مرات)',
    category: 'daily',
  },
];

export const CURATED_DUAA: DuaaItem[] = [
  // Quranic (6)
  {
    id: 'duaa-rabbana-atina',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    translation: 'Our Lord, give us in this world that which is good and in the Hereafter that which is good, and protect us from the punishment of the Fire.',
    ref: 'Surah Al-Baqarah 2:201',
    refAr: 'سورة البقرة ٢:٢٠١',
    category: 'quranic',
  },
  {
    id: 'duaa-la-tuzigh',
    arabic: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً إِنَّكَ أَنتَ الْوَهَّابُ',
    translation: 'Our Lord, let not our hearts deviate after You have guided us, and grant us from Yourself mercy. Indeed, You are the Bestower.',
    ref: 'Surah Ali ‘Imran 3:8',
    refAr: 'سورة آل عمران ٣:٨',
    category: 'quranic',
  },
  {
    id: 'duaa-zidni-ilma',
    arabic: 'رَّبِّ زِدْنِي عِلْمًا',
    translation: 'My Lord, increase me in knowledge.',
    ref: 'Surah Taha 20:114',
    refAr: 'سورة طه ٢٠:١١٤',
    category: 'quranic',
  },
  {
    id: 'duaa-hab-lana',
    arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
    translation: 'Our Lord, grant us from among our spouses and offspring comfort to our eyes, and make us an example for the righteous.',
    ref: 'Surah Al-Furqan 25:74',
    refAr: 'سورة الفرقان ٢٥:٧٤',
    category: 'quranic',
  },
  {
    id: 'duaa-muqimas-salah',
    arabic: 'رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِن ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ',
    translation: 'My Lord, make me an establisher of prayer, and from my descendants. Our Lord, and accept my supplication.',
    ref: 'Surah Ibrahim 14:40',
    refAr: 'سورة إبراهيم ١٤:٤٠',
    category: 'quranic',
  },
  {
    id: 'duaa-ighfir-li-walidayya',
    arabic: 'رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ',
    translation: 'Our Lord, forgive me and my parents and the believers the Day the account is established.',
    ref: 'Surah Ibrahim 14:41',
    refAr: 'سورة إبراهيم ١٤:٤١',
    category: 'quranic',
  },
  // Prophetic (6)
  {
    id: 'duaa-ilman-nafian',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    translation: 'O Allah, I ask You for beneficial knowledge, wholesome provision, and accepted deeds.',
    ref: 'After Fajr Prayer · Ibn Majah',
    refAr: 'بعد الفجر · سنن ابن ماجه',
    category: 'prophetic',
  },
  {
    id: 'duaa-hamm-hazan',
    arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْبُخْلِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ',
    translation: 'O Allah, I seek refuge in You from anxiety and grief, inability and laziness, cowardice and miserliness, heavy debt and being overpowered.',
    ref: 'Sahih Al-Bukhari',
    refAr: 'صحيح البخاري',
    category: 'prophetic',
  },
  {
    id: 'duaa-huda-tuqa',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَىٰ وَالتُّقَىٰ، وَالْعَفَافَ وَالْغِنَىٰ',
    translation: 'O Allah, I ask You for guidance, piety, chastity, and contentment.',
    ref: 'Sahih Muslim',
    refAr: 'صحيح مسلم',
    category: 'prophetic',
  },
  {
    id: 'duaa-muqallib-qulub',
    arabic: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَىٰ دِينِكَ',
    translation: 'O Turner of the hearts, keep my heart firm upon Your religion.',
    ref: 'Jami‘ At-Tirmidhi',
    refAr: 'جامع الترمذي',
    category: 'prophetic',
  },
  {
    id: 'duaa-afuw-karim',
    arabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي',
    translation: 'O Allah, You are Pardoning and love to pardon, so pardon me.',
    ref: 'Jami‘ At-Tirmidhi',
    refAr: 'جامع الترمذي',
    category: 'prophetic',
  },
  {
    id: 'duaa-afiyah-dunya',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ',
    translation: 'O Allah, I ask You for pardon and well-being in this world and in the Hereafter.',
    ref: 'Sunan Abi Dawud',
    refAr: 'سنن أبي داود',
    category: 'prophetic',
  },
  // Daily (6)
  {
    id: 'duaa-barakah-time',
    arabic: 'اللَّهُمَّ بَارِكْ لِي فِي وَقْتِي وَعَمَلِي، وَاجْعَلْهُ خَالِصًا لِوَجْهِكَ الْكَرِيمِ',
    translation: 'O Allah, bless me in my time and my work, and make it sincerely for Your noble sake.',
    ref: 'Daily Work & Focus',
    refAr: 'دعاء البركة في الوقت والعمل',
    category: 'daily',
  },
  {
    id: 'duaa-ease-matters',
    arabic: 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا',
    translation: 'O Allah, nothing is easy except what You make easy, and You make the difficult easy if You will.',
    ref: 'When Starting a Hard Task',
    refAr: 'عند تيسير الأمور الصعبة',
    category: 'daily',
  },
  {
    id: 'duaa-study-focus',
    arabic: 'اللَّهُمَّ انْفَعْنِي بِمَا عَلَّمْتَنِي، وَعَلِّمْنِي مَا يَنْفَعُنِي، وَزِدْنِي عِلْمًا',
    translation: 'O Allah, benefit me with what You have taught me, teach me what will benefit me, and increase me in knowledge.',
    ref: 'Before Studying · At-Tirmidhi',
    refAr: 'قبل المذاكرة · الترمذي',
    category: 'daily',
  },
  {
    id: 'duaa-sakinah',
    arabic: 'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    translation: 'O Allah, You are Peace and from You comes peace; blessed are You, O Possessor of Majesty and Honor.',
    ref: 'Daily Peace · Sahih Muslim',
    refAr: 'دعاء السكينة · صحيح مسلم',
    category: 'daily',
  },
  {
    id: 'duaa-gratitude',
    arabic: 'اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ',
    translation: 'O Allah, whatever blessing I or any of Your creation have received is from You alone; to You belong all praise and thanks.',
    ref: 'Daily Gratitude',
    refAr: 'دعاء الشكر اليومي',
    category: 'daily',
  },
  {
    id: 'duaa-good-end',
    arabic: 'رَبَّنَا أَفْرِغْ عَلَيْنَا صَبْرًا وَثَبِّتْ أَقْدَامَنَا وَانصُرْنَا',
    translation: 'Our Lord, pour upon us patience and plant firmly our feet and grant us victory.',
    ref: 'Surah Al-Baqarah 2:250',
    refAr: 'سورة البقرة ٢:٢٥٠',
    category: 'daily',
  },
];

export const CADENCE_PRESETS: Array<{ value: Cadence; labelEn: string; labelAr: string; minutes?: number }> = [
  { value: '15m', labelEn: '15 minutes', labelAr: '١٥ دقيقة', minutes: 15 },
  { value: '30m', labelEn: '30 minutes', labelAr: '٣٠ دقيقة', minutes: 30 },
  { value: '45m', labelEn: '45 minutes', labelAr: '٤٥ دقيقة', minutes: 45 },
  { value: '1h', labelEn: '1 hour', labelAr: 'ساعة واحدة', minutes: 60 },
  { value: '2h', labelEn: '2 hours', labelAr: 'ساعتان', minutes: 120 },
  { value: '3h', labelEn: '3 hours', labelAr: '٣ ساعات', minutes: 180 },
  { value: '4h', labelEn: '4 hours', labelAr: '٤ ساعات', minutes: 240 },
  { value: '6h', labelEn: '6 hours', labelAr: '٦ ساعات', minutes: 360 },
  { value: '8h', labelEn: '8 hours', labelAr: '٨ ساعات', minutes: 480 },
  { value: '12h', labelEn: '12 hours', labelAr: '١٢ ساعة', minutes: 720 },
  { value: 'custom', labelEn: 'Custom…', labelAr: 'مخصص…' },
  { value: 'off', labelEn: 'Off', labelAr: 'إيقاف' },
];

export function clampCustomCadenceMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 60;
  return Math.max(5, Math.min(1440, Math.round(minutes)));
}

export function cadenceToMinutes(cadence: Cadence, customMinutes: number): number | null {
  if (cadence === 'off') return null;
  if (cadence === 'custom') return clampCustomCadenceMinutes(customMinutes);
  const preset = CADENCE_PRESETS.find((c) => c.value === cadence);
  return preset?.minutes ?? 120;
}

export function formatCadenceShort(cadence: Cadence, customMinutes: number, lang: Language): string {
  const mins = cadenceToMinutes(cadence, customMinutes);
  if (mins === null) return lang === 'ar' ? 'متوقف' : 'Off';
  if (mins < 60) return lang === 'ar' ? `كل ${mins} د` : `Every ${mins}m`;
  if (mins % 60 === 0) {
    const hrs = mins / 60;
    return lang === 'ar' ? `كل ${hrs} س` : `Every ${hrs}h`;
  }
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return lang === 'ar' ? `كل ${hrs} س ${rem} د` : `Every ${hrs}h ${rem}m`;
}

export const DEFAULT_HABIT_LISTS: HabitList[] = [
  { id: 'islamic', name: 'Islamic', spiritual: true },
  { id: 'morning', name: 'Morning' },
  { id: 'general', name: 'General' },
];

export const DEFAULT_PREFERENCES: PreferencesState = {
  theme: 'dark',
  language: 'en',
  islamicMode: true,
  showTasbih: true,
  notificationsEnabled: true,

  bgColor: '#071310',
  bgPresetName: 'Velvet Forest',
  accentColor: '#36CE8F',
  accentPresetName: 'Emerald',
  secondaryColorMode: 'auto',
  secondaryColorUserSet: false,
  secondaryColor: '#E6C37A',
  secondaryPresetName: 'Warm Gold',
  bgStyle: 'geometric',
  patternIntensity: 'subtle',
  textSize: 'default',
  cornerRoundness: 'rounded',
  sidebarDefault: 'expanded',

  userName: '',
  weeklyGoal: 25,
  dailyFocusTarget: 120,
  weekStartsOn: 'saturday',

  remindTaskStart: true,
  taskLeadTime: '0',
  proactiveCheckInsEnabled: true,
  proactivePacing: 'gentle',
  missedTaskFollowUpMin: 20,
  habitNudgeTime: '18:00',
  browserNotificationsEnabled: false,
  eveningReviewEnabled: true,
  eveningReviewTime: '21:00',
  autoStartBreaks: false,
  alarmTone: 'soft-bell',
  alarmLength: 10,

  ayahEvery: '2h',
  ayahCustomMinutes: 90,
  ayahDisplayMode: 'both',
  ayahOrder: 'random',
  azkarEvery: '4h',
  azkarCustomMinutes: 180,
  azkarDisplayMode: 'both',
  azkarOrder: 'random',
  azkarFilter: 'all',
  azkarAfterPrayers: false,
  duaaEvery: '6h',
  duaaCustomMinutes: 180,
  duaaDisplayMode: 'both',
  duaaOrder: 'random',
  duaaFilter: 'all',
  voiceCuesEnabled: true,
  voiceCuesVolume: 0.8,
  voiceCuesName: '',
  voiceCueOnPomodoro: true,
  voiceCueOnTaskDone: true,
  voiceCueOnTasbihComplete: true,
  quietHoursEnabled: true,
  quietHoursStart: '23:00',
  quietHoursEnd: '05:00',
  pauseDuringFocus: true,
  prayerSound: 'makkah-adhan',
  customPrayerSoundName: null,
  prePrayerReminder: '10',
  city: 'cairo',
  customLat: 30.0444,
  customLng: 31.2357,
  customTimezone: 2,
  calculationMethod: 'egypt',
  asrMethod: 'shafi',

  screenMode: 'windowed',
  closeBehavior: 'tray',
  desktopIslandEnabled: false,
  desktopIslandDockTop: false,
  desktopIslandCollapsedContent: 'next-prayer',
  launchOnStartup: true,
  showTaskCountOnTaskbar: true,

  autoWeeklyBackup: true,
  lastBackupAt: 'Never',
};

export function createInitialData(): AppDataState {
  return createEmptyData();
}



export function computeLevelFromXP(xp: number): { level: number; currentXP: number; nextLevelXP: number; pct: number; title: string; titleAr: string } {
  const xpPerLevel = 220;
  const level = Math.max(1, Math.floor(xp / xpPerLevel) + 1);
  const currentXP = xp % xpPerLevel;
  const titles = ['Beginner', 'Steady', 'Focused', 'Consistent', 'Dedicated', 'Disciplined', 'Steadfast', 'Resolute', 'Exemplar', 'Master', 'Grandmaster'];
  const titlesAr = ['مبتدئ', 'ثابت', 'مركّز', 'منتظم', 'مخلص', 'منضبط', 'راسخ', 'عازم', 'قدوة', 'متقن', 'خبير'];
  const idx = Math.min(titles.length - 1, level - 1);
  return {
    level,
    currentXP,
    nextLevelXP: xpPerLevel,
    pct: Math.round((currentXP / xpPerLevel) * 100),
    title: titles[idx],
    titleAr: titlesAr[idx],
  };
}

export function createEmptyData(basePrefs?: Partial<PreferencesState>): AppDataState {
  return {
    preferences: { ...DEFAULT_PREFERENCES, ...(basePrefs ?? {}) },
    xp: 0,
    eveningReviewNote: '',
    onboardingCompleted: false,
    guideCompleted: false,
    pomodoroFocusMin: 25,
    pomodoroShortMin: 5,
    pomodoroLongMin: 15,
    workingHours: { start: '09:00', end: '18:00', days: [0, 1, 2, 3, 4, 6] },
    prayedByDate: {},
    customAyat: [],
    customAzkar: [],
    customDuaa: [],
    customDhikrPhrases: [],
    awardedMilestonesByWeek: {},
    lastAutoBackupISO: undefined,
    tasbih: { count: 0, target: 33, totalLifetime: 0, phraseIndex: 0 },
    habitLists: DEFAULT_HABIT_LISTS.map((l) => ({ ...l })),
    tasks: [],
    habits: [],
    sessions: [],
    activityLog: [],
    notifications: [],
  };
}
