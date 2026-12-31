/* Nazmli Local Assistant Engine
 * Offline, deterministic bilingual (EN + AR) planner assistant.
 * No external API, telemetry, or network requests required.
 * Integrates deeply with Nazmli's tasks, schedule, prayers, habits, focus timer, stats, and quick notes.
 */
import type {
  AppDataState,
  HabitItem,
  PrayerKey,
  PrayerSchedule,
  RepeatRule,
  TaskCategory,
  TaskItem,
  TaskPriority,
  ViewId,
} from "../types/nazmli";
import { formatCountdown } from "./prayerTimes";
import { addQuickNoteItem, loadQuickNotesStore, sortQuickNotes } from "./quickNotes";

export const ASSISTANT_STATE_STORE = "nazmli_assistant_local_v2";
export const ASSISTANT_CHAT_STORE = "nazmli_assistant_chat_v2";

export interface AssistantAction {
  label: string;
  command?: string;
  action?:
    | "undo"
    | "focus-task"
    | "open-task"
    | "auto-schedule"
    | "open-notes"
    | "go-habits"
    | "go-tasks"
    | "go-analytics";
  taskId?: string;
  kind?: "primary" | "secondary" | "danger";
}

export interface AssistantChatMessage {
  who: "me" | "bot";
  message: string;
  at: number;
  actions?: AssistantAction[];
}

export interface AssistantEngineDeps {
  getData: () => AppDataState;
  getPrayers: () => PrayerSchedule;
  getSelectedDate: () => string;
  onSelectDate: (iso: string) => void;
  restoreDataSnapshot: (snapshot: AppDataState) => void;
  replaceTasks: (tasks: TaskItem[]) => void;
  addTask: (task: Omit<TaskItem, "id" | "completed">) => TaskItem;
  updateTask: (id: string, patch: Partial<TaskItem>) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  addHabit: (
    name: string,
    nameAr: string,
    category: TaskCategory,
    targetPerWeek: number,
    listId: string,
    spiritual?: boolean,
  ) => void;
  toggleHabitDate?: (habitId: string, dateISO: string) => void;
  togglePrayerLogged?: (dateISO: string, prayer: PrayerKey) => void;
  startFocusSession: () => void;
  pauseFocusSession: () => void;
  startFocusOnTask?: (taskId: string) => void;
  openTaskDetails?: (taskId: string) => void;
  autoScheduleDay?: (dateISO: string) => {
    placed: Array<{ id: string; title: string; time: string }>;
    skipped: number;
  };
  clearCompletedTasks?: () => void;
  carryOverTasksToTomorrow?: () => number;
  goToFocusView: () => void;
  goToView?: (view: ViewId) => void;
  openQuickNotes?: () => void;
  emitMessages: (messages: AssistantChatMessage[]) => void;
}

interface RankedTask {
  t: TaskItem;
  score: number;
  why: string;
}

interface EngineState {
  lastTaskId: string | null;
  lastIntent: string;
  pending: { action: () => void } | null;
  turn: number;
  aliases: Record<string, string>;
  history: string[];
  choice: { ids: string[]; line: string } | null;
  forced: TaskItem | null;
  line: string;
  minutes?: number;
  skipped: string[];
  suggested: RankedTask | null;
}

interface ScheduleBlock {
  task: TaskItem;
  key: string;
  from: number;
  to: number;
  overlap?: boolean;
  outsideHours?: boolean;
}

export interface ParsedTaskResult {
  title: string;
  on?: string;
  deadline?: string;
  at?: string;
  minutes?: number;
  priority?: TaskPriority;
  category: TaskCategory;
  repeat?: RepeatRule;
  got: {
    at: boolean;
    date: boolean;
    minutes: boolean;
    priority: boolean;
    repeat: boolean;
  };
}

const STOP = new Set(
  (
    "the a an my me to as is it on at for from of and task tasks that this please i mark set make done finished finish completed delete remove cancel move change reschedule postpone delay start begin focus pomodoro timer habit habits did it that one this one tomorrow today please can you could you just already now called named " +
    "مهمه مهمتي المهمه من الي علي في الى انا ممكن خلصت انتهيت انجزت احذف امسح الغي انقل غير خلي ابدا بومودورو تركيز ركز عاده عادتي عملت دي ده هذه هذا ليها لها عليه عليها بكره بكرة غدا اليوم ارجو"
  ).split(/\s+/),
);

const WEEKDAYS: Array<{ keys: string[]; day: number }> = [
  { keys: ["sunday", "sun", "الاحد", "احد"], day: 0 },
  { keys: ["monday", "mon", "الاثنين", "اثنين"], day: 1 },
  { keys: ["tuesday", "tue", "tues", "الثلاثاء", "ثلاثاء"], day: 2 },
  { keys: ["wednesday", "wed", "الاربعاء", "اربعاء"], day: 3 },
  { keys: ["thursday", "thu", "thur", "thurs", "الخميس", "خميس"], day: 4 },
  { keys: ["friday", "fri", "الجمعه", "جمعه"], day: 5 },
  { keys: ["saturday", "sat", "السبت", "سبت"], day: 6 },
];

const MONTHS: Array<{ keys: string[]; month: number }> = [
  { keys: ["january", "jan", "يناير", "كانون الثاني"], month: 0 },
  { keys: ["february", "feb", "فبراير", "شباط"], month: 1 },
  { keys: ["march", "mar", "مارس", "اذار"], month: 2 },
  { keys: ["april", "apr", "ابريل", "نيسان"], month: 3 },
  { keys: ["may", "مايو", "ايار"], month: 4 },
  { keys: ["june", "jun", "يونيو", "حزيران"], month: 5 },
  { keys: ["july", "jul", "يوليو", "تموز"], month: 6 },
  { keys: ["august", "aug", "اغسطس", "اب"], month: 7 },
  { keys: ["september", "sep", "sept", "سبتمبر", "ايلول"], month: 8 },
  { keys: ["october", "oct", "اكتوبر", "تشرين الاول"], month: 9 },
  { keys: ["november", "nov", "نوفمبر", "تشرين الثاني"], month: 10 },
  { keys: ["december", "dec", "ديسمبر", "كانون الاول"], month: 11 },
];

const PRAYER_META: Array<{
  key: PrayerKey;
  label: string;
  labelAr: string;
  match: RegExp;
}> = [
  {
    key: "fajr",
    label: "Fajr",
    labelAr: "الفجر",
    match: /(?:^|\s)(?:fajr|alfajr|dawn|الفجر|فجر|الصبح)(?=\s|$)/i,
  },
  {
    key: "dhuhr",
    label: "Dhuhr",
    labelAr: "الظهر",
    match: /(?:^|\s)(?:dhuhr|zuhr|duhr|dzuhur|الظهر|ظهر|الجمعه)(?=\s|$)/i,
  },
  {
    key: "asr",
    label: "Asr",
    labelAr: "العصر",
    match: /(?:^|\s)(?:asr|alasr|العصر|عصر)(?=\s|$)/i,
  },
  {
    key: "maghrib",
    label: "Maghrib",
    labelAr: "المغرب",
    match: /(?:^|\s)(?:maghrib|magrib|sunset|المغرب|مغرب)(?=\s|$)/i,
  },
  {
    key: "isha",
    label: "Isha",
    labelAr: "العشاء",
    match: /(?:^|\s)(?:isha|ishaa|العشاء|عشاء|عشا)(?=\s|$)/i,
  },
];

const MANAGE =
  "add|delete|remove|move|reschedule|postpone|delay|shift|change|update|rename|split|undo|see|show|list|start|pause|mark|reopen|unschedule|log|note|plan|auto-?schedule|carry";

const PHRASES: Array<[RegExp, string]> = [
  // Focus
  [
    /^(?:i (?:want|need) to )?(?:focus|concentrate|lock in)(?: now| for a while)?$/,
    "start focus",
  ],
  [
    /^(?:i (?:want|need) to )?(?:study|work) now$/,
    "start focus",
  ],
  // Priorities / advice
  [
    /^(?:what are my top priorities|what needs my attention|what should i tackle|what is most urgent|what's most urgent|pick one for me)$/,
    "what should i do",
  ],
  [
    /^(?:what(?:'s| is) coming up this week|what do i have this week|how does this week look|my week)$/,
    "this week",
  ],
  // Adding (EN)
  [
    /^(?:remind me to|don't let me forget(?: to)?|i (?:need|have) to remember to|(?:add|create|make) (?:me )?(?:a )?(?:new )?(?:task|reminder|to-?do)(?: (?:to|for|called|named))?:?) (.+)$/,
    "add $1",
  ],
  [
    /^(?:put|add|stick|throw) (.+?) (?:on|to|onto|in) (?:my |the )?(?:to-?do )?(?:list|tasks|planner|schedule)$/,
    "add $1",
  ],
  [
    /^(?:i(?:'d| would) like to|i(?:'d| would) love to|i want to|i(?:'m| am) going to|i(?:'m| am) supposed to|i(?:'m| am) meant to|need to|have to) (?!focus\b|concentrate\b|know\b|see\b|check\b|show\b)(.+)$/,
    "add $1",
  ],
  [
    /^(?:write down|log) (.+?) (?:on|in) (?:my )?(?:to-?do )?(?:list|planner|calendar)$/,
    "add $1",
  ],
  [
    /^(?:i (?:need|have|ought) to|i've got to|i gotta|i must|i should) (?!check\b|see\b|focus\b)(.+)$/,
    "add $1",
  ],
  // Adding (AR)
  [
    /^(?:فكرني|ذكرني|لا تنسني|متنساش)\s+(?:بـ?|ان|أن|ب)?\s*(.+)$/u,
    "أضف $1",
  ],
  [
    /^(?:لازم|المفروض|محتاج أعمل|محتاج اعمل|عايز أعمل|عايز اعمل|عاوز اعمل|هعمل|سأعمل)\s+(.+)$/u,
    "أضف $1",
  ],
  [
    /^(?:حط|ضيف|أضف|اضف|سجل)\s+(.+?)\s+(?:في|على|علي|ب)\s*(?:قائمة\s*)?(?:المهام|مهامي|الجدول|المخطط)$/u,
    "أضف $1",
  ],
  // Undo / Help
  [
    /^(?:oops|go back|revert(?: that)?|take that back|undo (?:it|the last (?:one|thing|change)))$/,
    "undo",
  ],
  [
    /^(?:ارجع|تراجع عن اخر (?:حاجة|حاجه|تغيير|إجراء|اجراء)|الغِ آخر (?:حاجة|حاجه))$/u,
    "تراجع",
  ],
  [
    /^(?:what can i (?:say|ask)|how do(?:es)? (?:i use (?:you|this)|this work)|examples?|show examples)$/,
    "help",
  ],
  [
    /^(?:تقدر تعمل ايه|بتعمل ايه|إيه الأوامر|ايه الاوامر|أمثلة|امثله|كيف أستخدمك|ازاي استخدمك)$/u,
    "مساعدة",
  ],
  // Lists & summaries (EN)
  [
    /^(?:(?:what are|show(?: me)?|list|see|give me) )?(?:all )?(?:of )?(?:my )?(?:open )?(?:tasks|to-?dos?|(?:to-?do )?list|everything)$|^what(?:'s| is) on my (?:list|plate)$|^what (?:do i (?:have|need) to do|do i have|have i got(?: to do)?)$|^what(?:'s| is) left(?: to do)?$/,
    "show my tasks",
  ],
  [
    /^(?:what (?:have i|did i) (?:done|do|finish(?:ed)?|complete[d]?)(?: so far)?|show(?: me)? what i(?:'ve)? (?:did|done|finished))$/,
    "show completed tasks",
  ],
  [
    /^(?:what(?:'s| is| do i have)(?: planned| going on| on)?(?: for)?|how(?:'s| does)) (today|tonight|tomorrow)(?: look(?: like)?)?$/,
    "$1 schedule",
  ],
  [
    /^how (?:busy am i|much (?:is there|do i have) to do|am i doing)$/,
    "workload",
  ],
  // Lists & summaries (AR)
  [
    /^(?:إيه|ايه|ما|وريني|اعرض(?: لي)?|اظهر)\s*(?:المهام|مهامي|اللي عليا|المطلوب مني|كل مهامي)(?:\s*(?:المفتوحة|المفتوحه))?$/u,
    "اعرض مهامي",
  ],
  [
    /^(?:المهام المكتملة|المكتمل|إيه اللي خلصته|ايه اللي خلصته|خلصت إيه|خلصت ايه)$/u,
    "اعرض المهام المكتملة",
  ],
  [
    /^(?:إيه|ايه|ما|وريني|اعرض)\s*(?:اللي\s*)?(?:عندي|علي|مطلوب|جدول)?\s*(?:النهارده|النهاردة|اليوم)$/u,
    "جدول اليوم",
  ],
  [
    /^(?:إيه|ايه|ما|وريني|اعرض)\s*(?:اللي\s*)?(?:عندي|علي|مطلوب|جدول)?\s*(?:بكره|بكرة|غدا|غداً)$/u,
    "جدول بكرة",
  ],
  // Advice & Planning
  [
    /^(?:what (?:should|can|do) i (?:do|work on|start(?: with)?|tackle)(?: now| next| first)?|where (?:should|do) i (?:start|begin)|give me something to do|pick (?:a task|something)(?: for me)?|what(?:'s| is) (?:the )?most (?:important|urgent)(?: thing| task)?)$/,
    "what should i do",
  ],
  [
    /^(?:help me (?:plan|organi[sz]e)|organi[sz]e|sort out|plan)(?: out)? (?:my day|today)$/,
    "plan my day",
  ],
  [
    /^(?:رتبلي|رتب|نظم|نظّم|خطط|خطّط)\s*(?:لي\s*)?(?:يومي|اليوم|النهارده|النهاردة)$/u,
    "رتب يومي",
  ],
  // Completing (EN)
  [
    /^(?:(?:i(?:'m| am)|we(?:'re| are)) (?:done|finished)(?: with)?|i(?:'ve| have| got)? (?:just )?(?:done|did|finished|completed)|(?:i(?:'m| am) )?done with|(?:check|tick|cross) off|wrapped up|finish off) (.+)$/,
    "finished $1",
  ],
  [/^(?:check|tick|cross) (.+?) off(?: (?:my |the )?list)?$/, "finished $1"],
  [
    /^(?:mark|set) (.+?) (?:as )?(?:done|complete[d]?|finished)$|^(.+?) is (?:done|finished|complete[d]?)$/,
    "finished $1$2",
  ],
  // Completing (AR)
  [
    /^(?:انا\s+)?(?:خلصت|أنهيت|انهيت|انتهيت من|انجزت|أنجزت|كمّلت|كملت|عملت)\s+(.+)$/u,
    "خلصت $1",
  ],
  [
    /^(?:علم على|علّم على|سجل)\s+(.+?)\s+(?:كمكتملة|مكتملة|خلصت|تمت|منتهية)$/u,
    "خلصت $1",
  ],
  // Deleting (EN)
  [
    /^(?:get rid of|drop|erase|trash|scrap|bin|kill|nuke) (.+)$|^take (.+?) off(?: (?:my |the )?list)?$/,
    "delete $1$2",
  ],
  [
    /^(?:delete|remove) (.+?) from (?:my |the )?(?:list|tasks|planner|calendar)$/,
    "delete $1",
  ],
  // Deleting (AR)
  [
    /^(?:احذف|امسح|شيل|الغي|إلغاء|الغِ)\s+(.+?)\s*(?:من\s*(?:مهامي|القائمة|الجدول))?$/u,
    "احذف $1",
  ],
  // Moving and priority (EN)
  [
    /^(?:push|bump|shift|switch) (.+?)(?: back| forward)? (?:to|until|till|for) (.+)$/,
    "move $1 to $2",
  ],
  [
    /^(?:do|save) (.+?) (tomorrow|(?:on )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: instead)?$/,
    "move $1 to $2",
  ],
  [
    /^(?:put|push) (.+?) off (?:until|till|to) (.+)$/,
    "move $1 to $2",
  ],
  [/^(?:push back|put off|delay) (.+)$/, "postpone $1"],
  [
    /^(.+?) is (?:really |very |super )?(?:urgent|important|a priority)$|^prioriti[sz]e (.+)$/,
    "make $1$2 high priority",
  ],
  // Moving (AR)
  [
    /^(?:انقل|ودّي|ودي|حول|حوّل|رحل|رحّل|خلي)\s+(.+?)\s+(?:إلى|الى|لـ|ل|ليوم|على|علي)\s*(بكره|بكرة|غدا|غداً|اليوم|النهارده|الاحد|الأحد|الاثنين|الإثنين|الثلاثاء|الاربعاء|الأربعاء|الخميس|الجمعه|الجمعة|السبت|.{1,30}\d.*)$/u,
    "انقل $1 إلى $2",
  ],
];

const VERBS =
  "(?=(?:i finished|finished|mark|delete|remove|move|postpone|add|change|make|start|split|unschedule|reopen|خلصت|احذف|امسح|انقل|اجل|أجل|أضف|اضف|ضيف|خلي|غير|ابدأ|ابدا|صليت)(?=\\s|$))";
const JOIN = new RegExp(
  `\\s+(?:and then|and also|then|وبعدين|وبعد كده|ثم)\\s+${VERBS}|\\s+(?:and|و)\\s+(?=(?:i finished|finished|mark|delete|remove|move|postpone|add|change|make|start|split|unschedule|reopen|خلصت|احذف|انقل|أضف|اضف|ضيف)(?=\\s|$))`,
  "i",
);

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function todayKey(): string {
  return dateKey(new Date());
}

function addDaysKey(baseKey: string, deltaDays: number): string {
  const d = dateFromKey(baseKey);
  d.setDate(d.getDate() + deltaDays);
  return dateKey(d);
}

function dateFromKey(key: string): Date {
  return new Date(`${key}T12:00:00`);
}

function toTime(minutes: number): string {
  const clamped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

function parseHHMM(s?: string): number | null {
  if (!s) return null;
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function clean(s: string): string {
  return String(s || "")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .normalize("NFKD")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function words(s: string): string[] {
  return clean(s)
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return Math.max(a.length, b.length);
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        row[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = row;
  }
  return prev[b.length];
}

function fmtMinutes(n: number, isAr = false): string {
  const safe = Math.max(0, Math.round(n));
  if (safe >= 60) {
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    if (isAr) return m ? `${h}س ${m}د` : `${h}س`;
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  return isAr ? `${safe}د` : `${safe}m`;
}

function nextWeekdayISO(targetDay: number, forceNextWeek = false): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  const diff = (targetDay - d.getDay() + 7) % 7;
  let add = diff === 0 ? 7 : diff;
  if (forceNextWeek && diff !== 0 && diff <= 3) add += 7;
  d.setDate(d.getDate() + add);
  return dateKey(d);
}

function detectCategory(raw: string): TaskCategory {
  const c = clean(raw);
  if (
    /(quran|prayer|fajr|dhuhr|asr|maghrib|isha|azkar|dhikr|tasbih|mosque|dua|duaa|witr|duha|sunnah|قران|صلاه|فجر|ظهر|عصر|مغرب|عشاء|اذكار|ذكر|تسبيح|مسجد|دعاء|سنه|وتر|ضحي|تلاوه|حفظ)/i.test(
      c,
    )
  ) {
    return "spiritual";
  }
  if (
    /(study|revision|revise|exam|quiz|biology|bio|math|physics|chemistry|read|reading|chapter|lecture|course|homework|assignment|essay|thesis|research|مذاكره|امتحان|اختبار|احياء|رياضيات|فيزياء|كيمياء|قراءه|فصل|محاضره|واجب|دراسه|درس|بحث|كورس|تسميع)/i.test(
      c,
    )
  ) {
    return "study";
  }
  if (
    /(gym|workout|walk|run|doctor|dentist|call|mom|dad|family|groceries|shop|buy|clean|errand|laundry|cook|medicine|health|sleep|رياضه|جيم|مشي|جري|طبيب|دكتور|مكالمه|امي|ابي|اهلي|عائله|شراء|اشتري|تسوق|شخصي|تنظيف|مشوار|غسيل|طبخ)/i.test(
      c,
    )
  ) {
    return "personal";
  }
  return "work";
}

function smartHour(rawHour: number, meridiem?: string): number {
  let h = rawHour;
  const mer = (meridiem || "").toLowerCase();
  if (/(pm|م|مساء)/.test(mer)) {
    if (h < 12) h += 12;
  } else if (/(am|ص|صباح)/.test(mer)) {
    if (h === 12) h = 0;
  } else if (h >= 1 && h <= 6) {
    // Bare afternoon hours like "at 3" / "at 5" almost always mean PM in daily planning.
    h += 12;
  }
  return h;
}

function findPrayerKeyInText(text: string): PrayerKey | null {
  const c = clean(text);
  for (const p of PRAYER_META) {
    if (p.match.test(c)) return p.key;
  }
  return null;
}

function formatPrayerLabel(key: PrayerKey, isAr: boolean): string {
  const meta = PRAYER_META.find((p) => p.key === key);
  if (!meta) return key;
  return isAr ? meta.labelAr : meta.label;
}

function isFutureMonthDay(year: number, month: number, day: number): string | null {
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const d = new Date(year, month, day, 12, 0, 0);
  if (d.getMonth() !== month || d.getDate() !== day) return null;
  return dateKey(d);
}

export function parseTaskInput(
  rawInput: string,
  fallbackDate?: string,
  prayers?: PrayerSchedule,
): ParsedTaskResult {
  const raw = rawInput.replace(/[’‘]/g, "'").trim();
  let working = raw
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(
      /^(?:add\s+task|new\s+task|add|schedule|أضف\s+مهمة|اضف\s+مهمة|ضيف\s+مهمة|أضف|اضف|ضيف|سجل)\s*:?\s*/i,
      "",
    );

  const numberWords: Record<string, string> = {
    one: "1",
    two: "2",
    three: "3",
    four: "4",
    five: "5",
    six: "6",
    seven: "7",
    eight: "8",
    nine: "9",
    ten: "10",
  };
  working = working.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi,
    (word) => numberWords[word.toLowerCase()],
  );

  const got = {
    at: false,
    date: false,
    minutes: false,
    priority: false,
    repeat: false,
  };
  let dateStr: string | undefined;
  let timeStr: string | undefined;
  let minutes: number | undefined;
  let priority: TaskPriority | undefined;
  let repeat: RepeatRule | undefined;

  // 0. Repeat rule extraction
  if (/\b(?:every\s*day|daily)\b|يومي[اًًا]?|كل\s+يوم/i.test(working)) {
    repeat = "daily";
    got.repeat = true;
    working = working.replace(/\b(?:every\s*day|daily)\b|يومي[اًًا]?|كل\s+يوم/gi, " ");
  } else if (/\b(?:every\s+weekday|weekdays)\b|أيام\s+العمل|ايام\s+العمل/i.test(working)) {
    repeat = "weekdays";
    got.repeat = true;
    working = working.replace(/\b(?:every\s+weekday|weekdays)\b|أيام\s+العمل|ايام\s+العمل/gi, " ");
  } else if (/\b(?:every\s*week|weekly)\b|أسبوعي[اًًا]?|اسبوعي[اًًا]?|كل\s+(?:أسبوع|اسبوع)/i.test(working)) {
    repeat = "weekly";
    got.repeat = true;
    working = working.replace(/\b(?:every\s*week|weekly)\b|أسبوعي[اًًا]?|اسبوعي[اًًا]?|كل\s+(?:أسبوع|اسبوع)/gi, " ");
  }

  // 1. ISO date
  const isoMatch = working.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    dateStr = isoMatch[1];
    got.date = true;
    working = working.replace(isoMatch[0], " ");
  }

  // 2. Numeric short date (e.g., 15/1 or 1/15) — avoid matching times or ratios inside durations
  if (!dateStr) {
    const slashDate = working.match(/(?:^|\s)(?:on\s+|يوم\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s|$)/i);
    if (slashDate) {
      const a = Number(slashDate[1]);
      const b = Number(slashDate[2]);
      const rawYear = slashDate[3] ? Number(slashDate[3]) : new Date().getFullYear();
      const year = rawYear < 100 ? 2000 + rawYear : rawYear;
      // Treat first number as day if > 12 or Arabic context, else month/day
      const isArText = /[\u0600-\u06FF]/.test(working);
      let day = a > 12 || isArText ? a : b;
      let month = (a > 12 || isArText ? b : a) - 1;
      if (month > 11 && a <= 12) {
        day = b;
        month = a - 1;
      }
      let candidate = isFutureMonthDay(year, month, day);
      if (candidate && !slashDate[3] && candidate < todayKey()) {
        candidate = isFutureMonthDay(year + 1, month, day) || candidate;
      }
      if (candidate) {
        dateStr = candidate;
        got.date = true;
        working = working.replace(slashDate[0], " ");
      }
    }
  }

  // 3. Relative & named dates (EN & AR)
  if (!dateStr) {
    const c = clean(working);
    const nowYear = new Date().getFullYear();

    if (/(?:^| )(?:day after tomorrow|بعد بكره|بعد غد)(?= |$)/.test(c)) {
      dateStr = addDaysKey(todayKey(), 2);
      got.date = true;
      working = working.replace(
        /\bday after tomorrow\b|بعد\s+بكر[ةه]|بعد\s+غد/gi,
        " ",
      );
    } else if (/(?:^| )(?:tomorrow|tmrw|tmr|بكره|غدا|غد)(?= |$)/.test(c)) {
      dateStr = addDaysKey(todayKey(), 1);
      got.date = true;
      working = working.replace(
        /(?:\b(?:on|by|for)\s+)?\b(?:tomorrow|tmrw|tmr)\b|(?:لـ|ليوم\s+|يوم\s+)?(?:بكر[ةه]|غدًا|غداً|غدا|غد)/gi,
        " ",
      );
    } else if (/(?:^| )(?:today|tonight|اليوم|النهارده|الليله)(?= |$)/.test(c)) {
      const isTonight = /(?:^| )(?:tonight|الليله)(?= |$)/.test(c);
      dateStr = todayKey();
      got.date = true;
      if (isTonight && !got.at && !/\d/.test(working)) {
        // Leave time parsing to pick up tonight hint if no explicit time exists
      }
      working = working.replace(
        /(?:\b(?:on|by|for)\s+)?\b(?:today)\b|اليوم|النهارد[ةه]/gi,
        " ",
      );
    } else if (/(?:^| )(?:بعد يومين|خلال يومين)(?= |$)/.test(c)) {
      dateStr = addDaysKey(todayKey(), 2);
      got.date = true;
      working = working.replace(/(?:بعد|خلال)\s+يومين/gi, " ");
    } else if (/(?:^| )(?:بعد اسبوعين|خلال اسبوعين)(?= |$)/.test(c)) {
      dateStr = addDaysKey(todayKey(), 14);
      got.date = true;
      working = working.replace(/(?:بعد|خلال)\s+[أا]سبوعين/gi, " ");
    } else if (/(?:^| )(?:الاسبوع الجاي|الاسبوع القادم|بعد اسبوع|خلال اسبوع)(?= |$)/.test(c)) {
      dateStr = addDaysKey(todayKey(), 7);
      got.date = true;
      working = working.replace(
        /(?:[أا]ل[أا]سبوع\s+(?:الجاي|القادم)|(?:بعد|خلال)\s+[أا]سبوع)/gi,
        " ",
      );
    } else {
      const arRel = c.match(/(?:بعد|خلال)\s+(\d{1,2})\s+(يوم|ايام|اسبوع|اسابيع)/);
      const enRel = c.match(/\b(?:in|after)\s+(\d{1,2})\s+(days?|weeks?)\b/);
      const enOneWeek = /\b(?:in|after)\s+a\s+week\b|\bnext week\b/.test(c);
      const endOfWeek = /\b(?:end of (?:the )?week|this weekend|weekend)\b|نهايه الاسبوع|الويك اند/.test(c);

      if (arRel || enRel || enOneWeek) {
        const amount = arRel
          ? Number(arRel[1]) * (/اسبوع|اسابيع/.test(arRel[2]) ? 7 : 1)
          : enRel
            ? Number(enRel[1]) * (/weeks?/.test(enRel[2]) ? 7 : 1)
            : 7;
        if (amount > 0 && amount <= 366) {
          dateStr = addDaysKey(todayKey(), amount);
          got.date = true;
          working = working.replace(
            /\b(?:in|after)\s+\d{1,2}\s+(?:days?|weeks?)\b|\b(?:in|after)\s+a\s+week\b|\bnext week\b|(?:بعد|خلال)\s+\d{1,2}\s+(?:يوم|أيام|ايام|أسبوع|اسبوع|أسابيع|اسابيع)/gi,
            " ",
          );
        }
      } else if (endOfWeek) {
        // Friday in AR or Saturday/Friday depending on locale
        dateStr = nextWeekdayISO(5);
        got.date = true;
        working = working.replace(
          /\b(?:by\s+|on\s+|this\s+)?(?:end of (?:the )?week|weekend)\b|نهاي[ةه]\s+[أا]ل[أا]سبوع|الويك\s*اند/gi,
          " ",
        );
      }

      // Named month date (e.g., "Jan 15", "15 Jan", "15 يناير")
      if (!dateStr) {
        for (const mo of MONTHS) {
          const keyAlt = mo.keys.join("|");
          const m1 = c.match(new RegExp(`(?:^| )(${keyAlt})\\s+(\\d{1,2})(?= |$)`));
          const m2 = c.match(new RegExp(`(?:^| )(\\d{1,2})\\s+(${keyAlt})(?= |$)`));
          if (m1 || m2) {
            const dayNum = Number(m1 ? m1[2] : m2![1]);
            let candidate = isFutureMonthDay(nowYear, mo.month, dayNum);
            if (candidate && candidate < todayKey()) {
              candidate = isFutureMonthDay(nowYear + 1, mo.month, dayNum) || candidate;
            }
            if (candidate) {
              dateStr = candidate;
              got.date = true;
              const matchedMonth = m1 ? m1[1] : m2![2];
              working = working.replace(
                new RegExp(
                  `(?:\\b(?:on|by|for)\\s+)?(?:${matchedMonth}\\s+${dayNum}|${dayNum}\\s+${matchedMonth}|(?:يوم\\s+)?${dayNum}\\s+(?:يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر))`,
                  "i",
                ),
                " ",
              );
              break;
            }
          }
        }
      }

      // Weekdays
      if (!dateStr) {
        for (const wd of WEEKDAYS) {
          const hit = wd.keys.find((k) =>
            new RegExp(`(?:^| )${k}(?= |$)`).test(c),
          );
          if (hit) {
            const forceNext =
              /\bnext\s+(?:sun|mon|tue|wed|thu|fri|sat)/i.test(c) ||
              /(?:الجاي|القادم)/.test(c);
            dateStr = nextWeekdayISO(wd.day, forceNext);
            got.date = true;
            working = working.replace(
              new RegExp(
                `(?:\\b(?:on|this|next|by|for)\\s+)?\\b(?:sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)\\b|(?:يوم\\s+|لـ|لل)?(?:الأحد|الاحد|أحد|احد|الإثنين|الاثنين|إثنين|اثنين|الثلاثاء|ثلاثاء|الأربعاء|الاربعاء|أربعاء|اربعاء|الخميس|خميس|الجمعة|الجمعه|جمعة|جمعه|السبت|سبت)(?:\\s+(?:الجاي|القادم))?`,
                "gi",
              ),
              " ",
            );
            break;
          }
        }
      }
    }
  }

  // 4. Time range parsing (e.g. "5pm-7pm", "from 3 to 5", "from 14:00 to 16:00", "من 3 ل 5")
  const rangeMatch = working.match(
    /(?:\bfrom\s+|من\s+)?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|ص|م)?\s*(?:-|–|—|\bto\b|\btill\b|\buntil\b|إلى|الى|لـ|ل|حتى)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|ص|م)?\b/i,
  );
  if (rangeMatch && (rangeMatch[3] || rangeMatch[6] || /from|من|:/i.test(rangeMatch[0]))) {
    const shRaw = Number(rangeMatch[1]);
    const sm = Number(rangeMatch[2] || 0);
    const sMer = rangeMatch[3] || "";
    const ehRaw = Number(rangeMatch[4]);
    const em = Number(rangeMatch[5] || 0);
    const eMer = rangeMatch[6] || "";
    const sh = smartHour(shRaw, sMer || eMer);
    let eh = smartHour(ehRaw, eMer || sMer);
    // If start is afternoon (e.g. 5pm) and end is bare smaller number, infer PM too
    if (!eMer && eh < sh && ehRaw <= 12) eh += 12;
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;
    const dur = endMin - startMin;
    if (sh >= 0 && sh <= 23 && sm < 60 && eh <= 24 && em < 60 && dur >= 5 && dur <= 480) {
      timeStr = `${pad2(sh)}:${pad2(sm)}`;
      minutes = dur;
      got.at = true;
      got.minutes = true;
      working = working.replace(rangeMatch[0], " ");
    }
  }

  // 5. Prayer-relative time parsing ("after Maghrib", "before Asr", "بعد الفجر", "قبل المغرب")
  if (!timeStr && prayers) {
    const relPrayer = working.match(
      /(?:\b(after|before)|(بعد|قبل))\s+(?:صلاة\s+|صلاه\s+|أذان\s+|اذان\s+)?(fajr|dhuhr|zuhr|asr|maghrib|isha|sunrise|الفجر|فجر|الظهر|ظهر|العصر|عصر|المغرب|مغرب|العشاء|عشاء|عشا|الشروق|شروق)(?=\s|$)/i,
    );
    if (relPrayer) {
      const dirRaw = (relPrayer[1] || relPrayer[2] || "").toLowerCase();
      const prayerWord = relPrayer[3] || "";
      const isAfter = dirRaw === "after" || dirRaw === "بعد";
      let prayerTimeStr: string | undefined;
      if (/sunrise|شروق/i.test(prayerWord)) {
        prayerTimeStr = prayers.sunrise;
      } else {
        const key = findPrayerKeyInText(prayerWord);
        if (key) prayerTimeStr = prayers[key];
      }
      const pMin = parseHHMM(prayerTimeStr);
      if (pMin !== null) {
        const offset = isAfter ? 20 : -45;
        timeStr = toTime(pMin + offset);
        got.at = true;
        working = working.replace(relPrayer[0], " ");
      }
    }
  }

  // 6. Standard single time parsing (24h HH:mm, 12h 5pm / 5:30pm, bare "at 5", Arabic الساعة 5 مساءً)
  if (!timeStr) {
    const hhmm = working.match(
      /(?:\bat\s+|\bالساعة\s+|\bالساعه\s+)?\b(\d{1,2}):(\d{2})\s*(am|pm|ص|م|صباحا|صباحاً|مساء|مساءً)?\b/i,
    );
    if (hhmm) {
      let h = Number(hhmm[1]);
      const min = Number(hhmm[2]);
      const mer = (hhmm[3] || "").toLowerCase();
      if (/(pm|م|مساء)/.test(mer) && h < 12) h += 12;
      if (/(am|ص|صباح)/.test(mer) && h === 12) h = 0;
      if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
        timeStr = `${pad2(h)}:${pad2(min)}`;
        got.at = true;
        working = working.replace(hhmm[0], " ");
      }
    } else {
      const h12 = working.match(
        /(?:\bat\s+|\bالساعة\s+|\bالساعه\s+)?\b(\d{1,2})\s*(am|pm|ص|م|صباحا|صباحاً|مساء|مساءً)\b/i,
      );
      if (h12) {
        const h = smartHour(Number(h12[1]), h12[2]);
        if (h >= 0 && h <= 23) {
          timeStr = `${pad2(h)}:00`;
          got.at = true;
          working = working.replace(h12[0], " ");
        }
      } else {
        const bareAt = working.match(/\bat\s+(\d{1,2})\b/i);
        const arClock = working.match(/(?:الساعة|الساعه)\s+(\d{1,2})\b/i);
        const clockHit = bareAt || arClock;
        if (clockHit) {
          const rawH = Number(clockHit[1]);
          const h = rawH <= 23 ? smartHour(rawH) : -1;
          if (h >= 0 && h <= 23) {
            timeStr = `${pad2(h)}:00`;
            got.at = true;
            working = working.replace(clockHit[0], " ");
          }
        }
      }
    }
  }

  // 7. Time-of-day hints when no explicit clock time was given
  if (!timeStr) {
    if (/\b(?:in the morning|this morning|morning)\b|الصبح|صباحاً|صباحا/i.test(working)) {
      timeStr = "09:00";
      got.at = true;
      working = working.replace(
        /\b(?:in the morning|this morning|morning)\b|الصبح|صباحاً|صباحا/gi,
        " ",
      );
    } else if (/\b(?:in the afternoon|this afternoon|afternoon)\b|بعد\s+الظهر/i.test(working)) {
      timeStr = "14:30";
      got.at = true;
      working = working.replace(
        /\b(?:in the afternoon|this afternoon|afternoon)\b|بعد\s+الظهر/gi,
        " ",
      );
    } else if (/\b(?:in the evening|this evening|evening)\b|المساء|بالليل|بليل|في\s+المساء/i.test(working)) {
      timeStr = "18:30";
      got.at = true;
      working = working.replace(
        /\b(?:in the evening|this evening|evening)\b|المساء|بالليل|بليل|في\s+المساء/gi,
        " ",
      );
    } else if (/\btonight\b|الليل[ةه]/i.test(working)) {
      timeStr = "20:00";
      got.at = true;
      working = working.replace(/\btonight\b|الليل[ةه]/gi, " ");
    }
  }

  // 8. Duration parsing (EN & AR, including composite expressions)
  if (!minutes) {
    const comboEn = working.match(/\b(\d+)\s*h(?:r|rs|our|ours)?\s*(\d{1,2})\s*m(?:in|ins|inute|inutes)?\b/i);
    if (comboEn) {
      const parsedMin = Number(comboEn[1]) * 60 + Number(comboEn[2]);
      if (parsedMin >= 5 && parsedMin <= 480) {
        minutes = parsedMin;
        got.minutes = true;
        working = working.replace(comboEn[0], " ");
      }
    }
  }
  if (!minutes) {
    const arSpecials: Array<[RegExp, number]> = [
      [/ساعتين\s+ونص[ف]?/i, 150],
      [/ساع[ةه]\s+ونص[ف]?/i, 90],
      [/ساع[ةه]\s+[إا]لا\s+ربع/i, 45],
      [/ساع[ةه]\s+وربع/i, 75],
      [/ثلاث\s+ساعات/i, 180],
      [/ساعتين/i, 120],
      [/نص[ف]?\s*ساع[ةه]/i, 30],
      [/ثلث\s*ساع[ةه]/i, 20],
      [/ربع\s*ساع[ةه]/i, 15],
      [/\bquarter(?:\s+of)?\s+an\s+hour\b|\bquarter\s+hour\b/i, 15],
      [/\bhalf(?:\s+an)?\s+hour\b/i, 30],
      [/\b(?:an|one)\s+and\s+a\s+half\s+hours?\b/i, 90],
      [/\b(?:an|one)\s+hour\b/i, 60],
    ];
    for (const [re, mins] of arSpecials) {
      if (re.test(working)) {
        minutes = mins;
        got.minutes = true;
        working = working.replace(re, " ");
        break;
      }
    }
  }
  if (!minutes) {
    const durEn = working.match(
      /(?:for\s+|لمدة\s+|لمده\s+)?\b(\d+(?:\.\d+)?)\s*(min|mins|minute|minutes|m|hr|hrs|hour|hours|h|دقيقة|دقيقه|دقايق|دقائق|د|ساعة|ساعه|ساعات)\b/i,
    );
    if (durEn) {
      const val = Number(durEn[1]);
      const unit = durEn[2].toLowerCase();
      const isHour = /^(hr|hrs|hour|hours|h|ساع)/.test(unit);
      const parsedMin = Math.round(val * (isHour ? 60 : 1));
      if (parsedMin >= 5 && parsedMin <= 480) {
        minutes = parsedMin;
        got.minutes = true;
        working = working.replace(durEn[0], " ");
      }
    } else if (/(?:^|\s)ساع[ةه](?=\s|$)/i.test(working) && !got.at) {
      minutes = 60;
      got.minutes = true;
      working = working.replace(/(?:^|\s)ساع[ةه](?=\s|$)/i, " ");
    }
  }

  // 9. Priority parsing (fixed: Arabic مهمة "task" will NOT falsely trigger high priority!)
  if (
    /\b(?:low priority|p3|low|minor|not important|not urgent|whenever|someday|optional|no rush)\b|أولوية\s*منخفضة|اولويه\s*منخفضه|منخفض[ةه]|مش\s*مهم[ةه]?|مش\s*مستعجل[ةه]?|براحتي/i.test(
      working,
    )
  ) {
    priority = "low";
    got.priority = true;
    working = working.replace(
      /\b(?:low priority|p3|minor|not important|not urgent|whenever|someday|optional|no rush|low)\b|ب?أولوية\s*منخفضة|ب?اولويه\s*منخفضه|منخفض[ةه]|مش\s*مهم[ةه]?|مش\s*مستعجل[ةه]?|براحتي/gi,
      " ",
    );
  } else if (
    /\b(?:high priority|top priority|p1|urgent|important|critical|asap|high)\b|عاجل[ةه]?|مستعجل[ةه]?|ضروري[ةه]?|بسرع[ةه]|ب?أولوية\s*عالية|ب?اولويه\s*عاليه|مهم\s*جد[اًًا]?|مهم[ةه]\s*جد[اًًا]?|(?:^|\s)مهم(?=\s|$)|عال[ييةه]/i.test(
      working,
    )
  ) {
    priority = "high";
    got.priority = true;
    working = working.replace(
      /\b(?:high priority|top priority|p1|urgent|important|critical|asap|high)\b|ب?أولوية\s*عالية|ب?اولويه\s*عاليه|عاجل[ةه]?|مستعجل[ةه]?|ضروري[ةه]?|بسرع[ةه]|مهم\s*جد[اًًا]?|مهم[ةه]\s*جد[اًًا]?|(?:^|\s)مهم(?=\s|$)|عال[ييةه]/gi,
      " ",
    );
  } else if (
    /\b(?:medium priority|p2|normal|medium)\b|ب?أولوية\s*متوسطة|ب?اولويه\s*متوسطه|متوسط[ةه]|عادي[ةه]?/i.test(
      working,
    )
  ) {
    priority = "medium";
    got.priority = true;
    working = working.replace(
      /\b(?:medium priority|p2|normal|medium)\b|ب?أولوية\s*متوسطة|ب?اولويه\s*متوسطه|متوسط[ةه]|عادي[ةه]?/gi,
      " ",
    );
  }

  const title = working
    .replace(/\b(?:priority)\b/gi, " ")
    .replace(/(?:^|\s)(?:for|at|on|by|to|in|around|with|from|لمدة|لمده|في|على|علي|يوم|لـ|أولوية|اولويه)\s*$/gi, " ")
    .replace(/^\s*(?:for|at|on|by|to|in|of|with|that|a|an|في|على|علي|بـ|لمدة|لمده)\s+/i, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[,.\-:;،؛\s]+|[,.\-:;،؛\s]+$/g, "")
    .trim();

  return {
    title,
    on: got.at ? dateStr || fallbackDate || todayKey() : undefined,
    deadline: !got.at ? dateStr : undefined,
    at: timeStr,
    minutes,
    priority,
    category: detectCategory(title || raw),
    repeat,
    got,
  };
}

export function loadAssistantTranscript(): AssistantChatMessage[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(ASSISTANT_CHAT_STORE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(-60).map((entry: AssistantChatMessage) => {
      if (entry?.who === "bot" && typeof entry.message === "string") {
        if (entry.message.includes("Nazmli's offline planner assistant")) {
          return {
            ...entry,
            message:
              "Ask to add, complete, move, or prioritize tasks, track habits, plan your day, or check prayer times. Type “help” for examples.",
          };
        }
        if (entry.message.includes("أنا مساعد نظملي المحلي")) {
          return {
            ...entry,
            message:
              "اطلب إضافة أو إكمال أو نقل المهام، أو متابعة عاداتك، أو تخطيط يومك، أو عرض مواقيت الصلاة. اكتب «مساعدة» للأمثلة.",
          };
        }
      }
      return entry;
    });
  } catch {
    return [];
  }
}

export function clearAssistantTranscriptStorage(): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(ASSISTANT_CHAT_STORE);
    }
  } catch {
    // ignore storage errors
  }
}

function safeHabitStreak(habit: HabitItem, today: string): number {
  const dates = new Set(habit.completedDates || []);
  let streak = 0;
  let cursor = dates.has(today) ? today : addDaysKey(today, -1);
  while (dates.has(cursor)) {
    streak++;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

export class NazmliAssistantEngine {
  private deps: AssistantEngineDeps;
  private state: EngineState = {
    lastTaskId: null,
    lastIntent: "",
    pending: null,
    turn: 0,
    aliases: {},
    history: [],
    choice: null,
    forced: null,
    line: "",
    minutes: undefined,
    skipped: [],
    suggested: null,
  };
  private batch: AssistantChatMessage[] = [];

  constructor(deps: AssistantEngineDeps) {
    this.deps = deps;
    try {
      if (typeof localStorage !== "undefined") {
        const saved = JSON.parse(
          localStorage.getItem(ASSISTANT_STATE_STORE) || "{}",
        );
        if (saved && typeof saved === "object") {
          this.state.lastTaskId =
            typeof saved.lastTaskId === "string" ? saved.lastTaskId : null;
          this.state.lastIntent =
            typeof saved.lastIntent === "string" ? saved.lastIntent : "";
          this.state.aliases =
            saved.aliases && typeof saved.aliases === "object"
              ? saved.aliases
              : {};
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }

  public updateDeps(deps: AssistantEngineDeps): void {
    this.deps = deps;
  }

  public canUndo(): boolean {
    return this.state.history.length > 0;
  }

  public hasPendingConfirmation(): boolean {
    return Boolean(this.state.pending);
  }

  public hasPendingChoice(): boolean {
    return Boolean(this.state.choice);
  }

  public getGreeting(): AssistantChatMessage {
    const islamic = this.deps.getData().preferences.islamicMode;
    return {
      who: "bot",
      message: islamic
        ? this.sayText(
            "Ask to add, complete, move, or prioritize tasks, log habits or prayers, take quick notes, plan your day, or check prayer times. Type “help” for examples.",
            "اطلب إضافة أو إكمال أو نقل المهام، أو متابعة عاداتك وصلواتك، أو حفظ ملاحظات سريعة، أو تخطيط يومك، أو عرض مواقيت الصلاة. اكتب «مساعدة» للأمثلة.",
          )
        : this.sayText(
            "Ask to add, complete, move, or prioritize tasks, track habits, take quick notes, check your progress, or plan your day. Type “help” for examples.",
            "اطلب إضافة أو إكمال أو نقل المهام، أو متابعة عاداتك، أو حفظ ملاحظات سريعة، أو مراجعة تقدمك، أو تخطيط يومك. اكتب «مساعدة» للأمثلة.",
          ),
      at: Date.now(),
    };
  }

  public resetChat(): AssistantChatMessage {
    clearAssistantTranscriptStorage();
    this.state.pending = null;
    this.state.choice = null;
    this.state.forced = null;
    this.state.lastTaskId = null;
    this.state.lastIntent = "";
    this.state.line = "";
    this.state.minutes = undefined;
    this.state.skipped = [];
    this.state.suggested = null;
    this.persistState();
    const welcome = this.getGreeting();
    this.saveTranscript([welcome]);
    this.deps.emitMessages([welcome]);
    return welcome;
  }

  public triggerUndo(): void {
    this.batch = [];
    this.undoLast();
    this.flush();
  }

  public submit(rawInput: string, interpretedInput = rawInput): void {
    const raw = rawInput.trim();
    if (!raw) return;

    this.batch = [];
    this.say("me", raw);

    const lines = interpretedInput
      .split(/[\n;؛]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const line of lines) {
      if (!this.handle(line)) this.respondToUnknown(line);
      if (this.state.choice || this.state.pending) break;
    }

    this.flush();
  }

  public submitAIResponse(
    rawInput: string,
    result: {
      commands?: string[];
      reply?: string;
      suggestedActions?: Array<{ label: string; command: string }>;
    },
  ): void {
    const raw = rawInput.trim();
    if (!raw) return;

    this.batch = [];
    this.say("me", raw);

    const cmds = (result.commands || []).map((c) => c.trim()).filter(Boolean);
    const reply = (result.reply || "").trim();
    const actions: AssistantAction[] | undefined =
      result.suggestedActions?.length
        ? result.suggestedActions.map((a) => ({
            label: a.label,
            command: a.command,
            kind: "primary" as const,
          }))
        : undefined;

    let executedAny = false;
    for (const cmd of cmds) {
      const subLines = cmd
        .split(/[\n;؛]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const line of subLines) {
        if (this.handle(line)) {
          executedAny = true;
        }
        if (this.state.choice || this.state.pending) break;
      }
      if (this.state.choice || this.state.pending) break;
    }

    if (reply && !this.state.choice && !this.state.pending) {
      this.say("bot", reply, !executedAny ? actions : undefined);
    } else if (!executedAny && !reply) {
      if (!this.handle(raw)) this.respondToUnknown(raw);
    }

    this.flush();
  }

  public submitNotice(rawInput: string, botReply: string): void {
    const raw = rawInput.trim();
    const reply = botReply.trim();
    if (!raw || !reply) return;

    this.batch = [];
    this.say("me", raw);
    this.say("bot", reply);
    this.flush();
  }

  private isAr(): boolean {
    return this.deps.getData().preferences.language === "ar";
  }

  private islamicOn(): boolean {
    return Boolean(this.deps.getData().preferences.islamicMode);
  }

  private sayText(en: string, ar: string): string {
    return this.isAr() ? ar : en;
  }

  private fmtDate(key: string): string {
    return dateFromKey(key).toLocaleDateString(
      this.isAr() ? "ar-EG" : undefined,
      {
        weekday: "long",
        day: "numeric",
        month: "short",
      },
    );
  }

  private openTasks(): TaskItem[] {
    return this.deps.getData().tasks.filter((t) => !t.completed && !t.failed);
  }

  private doneTasks(): TaskItem[] {
    return this.deps.getData().tasks.filter((t) => t.completed);
  }

  private findId(id: string | null): TaskItem | undefined {
    if (!id) return undefined;
    return this.deps.getData().tasks.find((t) => String(t.id) === String(id));
  }

  private persistState(): void {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(
        ASSISTANT_STATE_STORE,
        JSON.stringify({
          lastTaskId: this.state.lastTaskId,
          lastIntent: this.state.lastIntent,
          aliases: this.state.aliases,
        }),
      );
    } catch {
      // ignore storage errors
    }
  }

  private saveTranscript(list: AssistantChatMessage[]): void {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(
        ASSISTANT_CHAT_STORE,
        JSON.stringify(list.slice(-80)),
      );
    } catch {
      // ignore storage errors
    }
  }

  private say(
    who: "me" | "bot",
    message: string,
    actions?: AssistantAction[],
  ): void {
    const entry: AssistantChatMessage = {
      who,
      message: String(message),
      at: Date.now(),
      ...(actions && actions.length ? { actions } : {}),
    };
    this.batch.push(entry);
  }

  private flush(): void {
    if (!this.batch.length) return;
    const existing = loadAssistantTranscript();
    const combined = [...existing, ...this.batch].slice(-80);
    this.saveTranscript(combined);
    this.deps.emitMessages([...this.batch]);
    this.batch = [];
  }

  private snapshot(): void {
    try {
      this.state.history.push(JSON.stringify(this.deps.getData()));
      if (this.state.history.length > 12) this.state.history.shift();
    } catch {
      // ignore
    }
  }

  private undoLast(): void {
    if (!this.state.history.length) {
      this.say(
        "bot",
        this.sayText(
          "There is nothing to undo in this session.",
          "لا يوجد إجراء يمكن التراجع عنه الآن.",
        ),
      );
      return;
    }
    const previous = JSON.parse(this.state.history.pop()!) as AppDataState;
    this.deps.restoreDataSnapshot(previous);
    this.persistState();
    this.say(
      "bot",
      this.sayText(
        "Undone. Your previous planner data has been restored.",
        "تم التراجع. أعدت بيانات المخطط إلى حالتها السابقة.",
      ),
    );
  }

  private respondToUnknown(input: string): void {
    const x = clean(input);
    if (
      /\b(i am|im|i m|i'm) (tired|exhausted|overwhelmed|stressed|burnt out|burned out|bored)\b|تعبان|مرهق|مضغوط|مشغول اوي|زهقان/.test(
        x,
      )
    ) {
      this.say(
        "bot",
        this.sayText(
          "Sounds like you could use a lighter next step. I can pick a small task, show what's urgent, or help reorganize today. Nothing was changed.",
          "يبدو أنك تحتاج خطوة أخف. أقدر أختار لك مهمة صغيرة، أو أعرض العاجل، أو أرتب يومك. لم أغيّر شيئاً.",
        ),
        [
          {
            label: this.sayText("Quick 15m task", "مهمة سريعة ١٥ د"),
            command: this.sayText("I have 15 minutes", "عندي 15 دقيقة"),
            kind: "primary",
          },
          {
            label: this.sayText("Plan my day", "رتب يومي"),
            command: this.sayText("Plan my day", "رتب يومي"),
          },
          {
            label: this.sayText("Start focus", "ابدأ التركيز"),
            command: this.sayText("Start focus", "ابدأ التركيز"),
          },
        ],
      );
      return;
    }
    const trimmed = input.replace(/[\n\r]/g, " ").slice(0, 70);
    this.say(
      "bot",
      this.sayText(
        `I'm not sure how to help with that yet. Right now I can manage your tasks, habits, notes, and schedule — or tap below to add “${trimmed.slice(0, 32)}” as a task.`,
        `لم أفهم المطلوب تماماً. أستطيع حالياً إدارة مهامك وعاداتك وملاحظاتك وجدولك — أو اضغط بالأسفل لإضافة «${trimmed.slice(0, 28)}» كمهمة.`,
      ),
      [
        {
          label: this.sayText(`Add “${trimmed.slice(0, 26)}”`, `أضف «${trimmed.slice(0, 24)}»`),
          command: this.sayText(`add ${trimmed}`, `أضف ${trimmed}`),
          kind: "primary",
        },
        {
          label: this.sayText("Help", "مساعدة"),
          command: this.sayText("help", "مساعدة"),
        },
      ],
    );
  }

  private buildScheduleBlocks(): ScheduleBlock[] {
    const open = this.openTasks();
    const startMin = parseHHMM(this.deps.getData().workingHours.start) ?? 9 * 60;
    const endMin = parseHHMM(this.deps.getData().workingHours.end) ?? 18 * 60;

    const byDate = new Map<string, TaskItem[]>();
    for (const task of open) {
      const key = task.dueDate || todayKey();
      const items = byDate.get(key) || [];
      items.push(task);
      byDate.set(key, items);
    }

    const blocks: ScheduleBlock[] = [];
    for (const [key, tasks] of byDate) {
      const fixed: ScheduleBlock[] = tasks
        .filter((task) => Boolean(task.startTime))
        .map((task) => {
          const from = parseHHMM(task.startTime) ?? startMin;
          const to = from + Math.max(5, Number(task.durationMin) || 30);
          return {
            task,
            key,
            from,
            to,
            overlap: false,
            outsideHours: from < startMin || to > endMin,
          };
        })
        .sort((a, b) => a.from - b.from);

      for (let i = 0; i < fixed.length; i++) {
        for (let j = i + 1; j < fixed.length && fixed[j].from < fixed[i].to; j++) {
          fixed[i].overlap = true;
          fixed[j].overlap = true;
        }
      }
      blocks.push(...fixed);

      const occupied = [...fixed].sort((a, b) => a.from - b.from);
      const flexible = tasks
        .filter((task) => !task.startTime)
        .sort((a, b) => {
          const priority = (p: TaskPriority) =>
            p === "high" ? 3 : p === "medium" ? 2 : 1;
          return priority(b.priority) - priority(a.priority);
        });

      for (const task of flexible) {
        const duration = Math.max(5, Number(task.durationMin) || 30);
        let cursor = startMin;
        let placed: ScheduleBlock | null = null;
        for (const block of occupied) {
          if (cursor + duration <= block.from) {
            placed = { task, key, from: cursor, to: cursor + duration };
            break;
          }
          cursor = Math.max(cursor, block.to);
        }
        if (!placed && cursor + duration <= endMin) {
          placed = { task, key, from: cursor, to: cursor + duration };
        }
        if (!placed) {
          const overflowStart = Math.max(cursor, endMin);
          placed = {
            task,
            key,
            from: overflowStart,
            to: overflowStart + duration,
            outsideHours: true,
          };
        }
        blocks.push(placed);
        occupied.push(placed);
        occupied.sort((a, b) => a.from - b.from);
      }
    }

    return blocks.sort((a, b) => a.key.localeCompare(b.key) || a.from - b.from);
  }

  private scheduleBlocksForDay(key: string): ScheduleBlock[] {
    return this.buildScheduleBlocks()
      .filter((b) => b.key === key)
      .sort((a, b) => a.from - b.from);
  }

  private matchTasks(
    text: string,
    pool: TaskItem[] = this.deps.getData().tasks,
  ): TaskItem[] {
    let q = clean(text);
    for (const [nick, full] of Object.entries(this.state.aliases || {})) {
      q = ` ${q} `.split(` ${nick} `).join(` ${full} `).trim();
    }
    const qw = words(q);
    if (!q) return [];
    const scored = pool
      .map((task) => {
        const name = clean(task.title);
        const nw = words(task.title);
        if (!name) return { task, score: 0 };
        if (q === name) return { task, score: 200 + name.length };
        if (q.includes(name)) return { task, score: 100 + name.length };
        if (name.includes(q) && q.length >= 3) return { task, score: 85 + q.length };
        let hits = 0;
        for (const n of nw) {
          if (
            qw.some(
              (w) =>
                w === n ||
                (Math.min(w.length, n.length) >= 4 &&
                  (w.startsWith(n) || n.startsWith(w))),
            )
          ) {
            hits++;
          } else if (
            qw.some(
              (w) =>
                Math.min(w.length, n.length) >= 5 && editDistance(w, n) <= 1,
            )
          ) {
            hits += 0.7;
          }
        }
        const coverage = nw.length ? hits / nw.length : 0;
        const precision = qw.length ? Math.min(1, hits / qw.length) : 0;
        return {
          task,
          score: coverage * 55 + precision * 25 + (name.startsWith(q) ? 15 : 0),
        };
      })
      .filter((x) => x.score >= 28)
      .sort((a, b) => b.score - a.score);

    if (!scored.length) return [];
    const same = scored.filter(
      (x) => qw.length && qw.every((w) => words(x.task.title).includes(w)),
    );
    if (scored[0].score < 100 && same.length > 1)
      return same.map((x) => x.task);
    if (scored.length > 1 && scored[0].score - scored[1].score < 7) {
      return scored
        .filter((x) => scored[0].score - x.score < 7)
        .map((x) => x.task);
    }
    return [scored[0].task];
  }

  private matchHabit(text: string): HabitItem[] {
    const habits = this.deps.getData().habits || [];
    const q = clean(text);
    const qw = words(q);
    if (!q || !habits.length) return [];
    const scored = habits
      .map((habit) => {
        const names = [clean(habit.name), clean(habit.nameAr)].filter(Boolean);
        let best = 0;
        for (const name of names) {
          if (q === name) best = Math.max(best, 200);
          else if (q.includes(name)) best = Math.max(best, 110 + name.length);
          else if (name.includes(q) && q.length >= 3) best = Math.max(best, 90);
          else {
            const nw = words(name);
            let hits = 0;
            for (const n of nw) {
              if (
                qw.some(
                  (w) =>
                    w === n ||
                    (Math.min(w.length, n.length) >= 4 &&
                      (w.startsWith(n) || n.startsWith(w))),
                )
              ) {
                hits++;
              }
            }
            if (nw.length) {
              const cov = hits / nw.length;
              const prec = qw.length ? hits / qw.length : 0;
              best = Math.max(best, cov * 60 + prec * 25);
            }
          }
        }
        return { habit, score: best };
      })
      .filter((x) => x.score >= 30)
      .sort((a, b) => b.score - a.score);
    return scored.map((x) => x.habit);
  }

  private chooseTask(
    text: string,
    pool: TaskItem[] = this.deps.getData().tasks,
  ): TaskItem | null {
    if (this.state.forced) return this.state.forced;
    const matches = this.matchTasks(text, pool);
    if (matches.length === 1) {
      this.state.lastTaskId = matches[0].id;
      this.persistState();
      return matches[0];
    }
    if (matches.length > 1) {
      const top = matches.slice(0, 5);
      this.state.choice = { ids: top.map((t) => t.id), line: this.state.line };
      this.say(
        "bot",
        this.sayText(
          "I found a few matches. Which one did you mean?\n" +
            top.map((t, i) => `${i + 1}) ${t.title}`).join("\n"),
          "وجدت أكثر من مهمة محتملة. تقصد أي واحدة؟\n" +
            top.map((t, i) => `${i + 1}) ${t.title}`).join("\n"),
        ),
        [
          ...top.map((t, i) => ({
            label: `${i + 1}) ${t.title.slice(0, 22)}`,
            command: String(i + 1),
            kind: "secondary" as const,
          })),
          {
            label: this.sayText("Cancel", "إلغاء"),
            command: this.sayText("cancel", "إلغاء"),
          },
        ],
      );
      return null;
    }
    this.say(
      "bot",
      this.sayText(
        "I couldn't match that to a task. Try a few words from its exact title.",
        "لم أجد مهمة بهذا الاسم. جرّب كتابة كلمتين أو ثلاث من عنوانها.",
      ),
      [
        {
          label: this.sayText("Show my tasks", "اعرض مهامي"),
          command: this.sayText("show my tasks", "اعرض مهامي"),
        },
      ],
    );
    return null;
  }

  private extractTaskReference(original: string): string {
    return original
      .replace(
        /^(?:please\s+)?(?:move|reschedule|postpone|delay|shift|delete|remove|cancel|finish|finished|complete|completed|mark|reopen|uncheck|unschedule|update|change|edit|rename|make|set|انقل|اجل|أجل|احذف|امسح|الغي|خلصت|انهيت|افتح|شيل\s+وقت|خلي|اجعل|عدل|عدّل|غير|غيّر)\s+/i,
        "",
      )
      .replace(/^(?:the\s+)?(?:task\s+)?(?:المهمة\s+|المهمه\s+)?/i, "")
      .replace(
        /\s+(?:to|until|till|for|by|إلى|الى|لـ|ل)\s+(?:tomorrow|today|tonight|next\s+\w+|\w+day|بكرة|بكره|غدا|اليوم|الاحد|الأحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|الجمعة|السبت|\d{1,2}(?::\d{2})?\s*(?:am|pm|ص|م)?)\b.*$/i,
        "",
      )
      .replace(
        /\s+(?:(?:at|for|to|by|لمدة|الساعة|الساعه)\s+)?\d+(?::\d+)?\s*(?:am|pm|hours?|hrs?|minutes?|mins?|min|m|h|ساعة|ساعات|دقيقة|دقائق|ص|م)?\b.*$/i,
        "",
      )
      .replace(
        /\s+(?:earlier|later|high|low|medium|urgent|important|not\s+done|done|open|عالية|منخفضة|متوسطة|مكتملة)\b.*$/i,
        "",
      )
      .trim();
  }

  private isPurePronounReference(original: string, extractedRef: string): boolean {
    if (!this.state.lastTaskId || this.state.forced) return false;
    const hasPronounToken =
      /\b(?:it|that|this|that one|this one|the task|its|them)\b|(?:^|\s)(?:دي|ده|المهمه|هي|هو|عليها|عليه)(?=\s|$)/i.test(
        clean(original),
      );
    if (!hasPronounToken) return false;
    const explicitWords = words(extractedRef).filter(
      (w) => !/^(?:one|stuff|thing|حاجة|حاجه|شغلة)$/i.test(w),
    );
    return explicitWords.length === 0 && Boolean(this.findId(this.state.lastTaskId));
  }

  private resolveTaskReferenceCleanly(text: string): boolean {
    if (this.state.forced) return true;
    const original = text.trim();
    const reference = this.extractTaskReference(original);
    if (this.isPurePronounReference(original, reference)) {
      return true;
    }
    return this.matchTasks(reference || original).length > 0;
  }

  private referencedTask(text: string): TaskItem | null {
    const original = text.trim();
    const reference = this.extractTaskReference(original);
    if (this.isPurePronounReference(original, reference)) {
      const previous = this.findId(this.state.lastTaskId);
      if (previous) return previous;
    }

    return this.chooseTask(reference || original);
  }

  private askConfirm(
    message: string,
    action: () => void,
    isDanger = false,
  ): void {
    this.state.pending = { action };
    this.say("bot", message, [
      {
        label: this.sayText("Confirm", "تأكيد"),
        command: this.sayText("yes", "نعم"),
        kind: isDanger ? "danger" : "primary",
      },
      {
        label: this.sayText("Cancel", "إلغاء"),
        command: this.sayText("no", "لا"),
        kind: "secondary",
      },
    ]);
  }

  private handleConfirmation(x: string): boolean {
    if (!this.state.pending) return false;
    if (/^(yes|yeah|yep|yup|sure|ok|okay|confirm|do it|نعم|ايوه|اه|تمام|اكد|موافق|نفذ)$/i.test(x.trim())) {
      const action = this.state.pending.action;
      this.state.pending = null;
      action();
      return true;
    }
    if (/^(no|nope|cancel|forget that|never mind|nevermind|stop|لا|الغاء|خلاص|بلاش|مش عايز)$/i.test(x.trim())) {
      this.state.pending = null;
      this.say(
        "bot",
        this.sayText(
          "Cancelled. Nothing was changed.",
          "تم الإلغاء. لم أغيّر شيئاً.",
        ),
      );
      return true;
    }
    this.say(
      "bot",
      this.sayText(
        "That action is still waiting for your confirmation. Tap Confirm or Cancel below.",
        "ما زال الإجراء ينتظر تأكيدك. اضغط «تأكيد» أو «إلغاء» بالأسفل.",
      ),
      [
        {
          label: this.sayText("Confirm", "تأكيد"),
          command: this.sayText("yes", "نعم"),
          kind: "primary",
        },
        {
          label: this.sayText("Cancel", "إلغاء"),
          command: this.sayText("no", "لا"),
          kind: "secondary",
        },
      ],
    );
    return true;
  }

  private splitCoordinatedTitles(title: string): string[] {
    // Do NOT naively split phrases like "buy salt and pepper" or "pros and cons".
    // Only split when the user wrote explicit separators or an unmistakable repeated action verb.
    const byVerb = title.split(
      /\s+(?:and|&|و)\s+(?=(?:buy|call|email|send|read|study|write|review|finish|fix|clean|check|book|prepare|pay|meet|pick up|submit|اشتري|اتصل|ارسل|اقرأ|ذاكر|اكتب|راجع|خلص|صلح|نظف|احجز|جهز|ادفع|قابل|سلم)(?=\s|$))/i,
    );
    if (byVerb.length > 1) {
      return byVerb.map((p) => p.trim()).filter(Boolean);
    }
    return [title];
  }

  private botAddTask(raw: string): void {
    const parsed = parseTaskInput(
      raw,
      this.deps.getSelectedDate(),
      this.islamicOn() ? this.deps.getPrayers() : undefined,
    );
    if (!parsed.title) {
      this.say(
        "bot",
        this.sayText(
          "What should I call the task? Try “Add biology revision for tomorrow at 5pm”.",
          "ما اسم المهمة؟ مثال: «أضف مذاكرة أحياء بكرة الساعة 5».",
        ),
      );
      return;
    }

    const titles = this.splitCoordinatedTitles(parsed.title);
    if (titles.length > 5) {
      this.say(
        "bot",
        this.sayText(
          "That looks like a long list. Add up to five tasks at a time so I can keep each one clear.",
          "القائمة طويلة قليلاً. أضف حتى خمس مهام في المرة الواحدة لتبقى واضحة ومرتبة.",
        ),
      );
      return;
    }

    const dueDate =
      parsed.on || parsed.deadline || this.deps.getSelectedDate() || todayKey();
    const durationMin = parsed.minutes ?? 30;
    const priority = parsed.priority ?? "medium";
    this.snapshot();
    const added: TaskItem[] = titles.map((title) =>
      this.deps.addTask({
        title: title.replace(/^[,;\s،؛]+|[,;\s،؛]+$/g, ""),
        dueDate,
        startTime: parsed.at,
        durationMin,
        priority,
        category: detectCategory(title),
        ...(parsed.repeat ? { repeat: parsed.repeat } : {}),
      }),
    );
    const last = added[added.length - 1];
    if (last) this.state.lastTaskId = last.id;
    this.persistState();
    this.deps.onSelectDate(dueDate);

    const priorityLabel =
      priority === "high"
        ? this.sayText(" · high priority", " · أولوية عالية")
        : priority === "low"
          ? this.sayText(" · low priority", " · أولوية منخفضة")
          : "";
    const repeatLabel = parsed.repeat
      ? this.sayText(` · repeats ${parsed.repeat}`, ` · تكرار ${parsed.repeat === "daily" ? "يومي" : parsed.repeat === "weekly" ? "أسبوعي" : "أيام العمل"}`)
      : "";
    const details = `${this.fmtDate(dueDate)}${parsed.at ? this.sayText(` at ${parsed.at}`, ` الساعة ${parsed.at}`) : ""} · ${fmtMinutes(durationMin, this.isAr())}${priorityLabel}${repeatLabel}`;

    const actions: AssistantAction[] = [];
    if (added.length === 1) {
      actions.push({
        label: this.sayText("Start focus", "ابدأ التركيز"),
        action: "focus-task",
        taskId: added[0].id,
        kind: "primary",
      });
      if (this.deps.openTaskDetails) {
        actions.push({
          label: this.sayText("Details", "التفاصيل"),
          action: "open-task",
          taskId: added[0].id,
        });
      }
    }
    actions.push({
      label: this.sayText("Undo", "تراجع"),
      action: "undo",
    });

    this.say(
      "bot",
      this.sayText(
        added.length === 1
          ? `Added “${added[0].title}” · ${details}.`
          : `Added ${added.length} tasks: ${added.map((t) => `“${t.title}”`).join(", ")} · ${details}.`,
        added.length === 1
          ? `تمت إضافة «${added[0].title}» · ${details}.`
          : `تمت إضافة ${added.length} مهام: ${added.map((t) => `«${t.title}»`).join("، ")} · ${details}.`,
      ),
      actions,
    );
  }

  private listTasks(
    pool: TaskItem[],
    heading: string,
    actions?: AssistantAction[],
  ): void {
    if (!pool.length) {
      this.say(
        "bot",
        heading + "\n" + this.sayText("Nothing here.", "لا توجد مهام هنا."),
        actions,
      );
      return;
    }
    const lines = pool.slice(0, 20).map((t, i) => {
      const pMark = t.priority === "high" ? " · !" : "";
      const timeStr = t.startTime ? ` ${t.startTime}` : "";
      const dueStr = t.dueDate
        ? ` · ${this.fmtDate(t.dueDate)}${timeStr}`
        : "";
      return `${i + 1}. ${t.title} · ${fmtMinutes(t.durationMin || 30, this.isAr())}${pMark}${dueStr}`;
    });
    this.say(
      "bot",
      heading +
        "\n" +
        lines.join("\n") +
        (pool.length > 20
          ? this.sayText(
              `\n… and ${pool.length - 20} more`,
              `\n… و${pool.length - 20} مهام أخرى`,
            )
          : ""),
      actions,
    );
  }

  private taskSummary(): void {
    const open = this.openTasks();
    const done = this.doneTasks();
    const totalMinutes = open.reduce(
      (n, t) => n + (Number(t.durationMin) || 0),
      0,
    );
    const urgent = open.filter((t) => t.priority === "high").length;
    const overdue = open.filter(
      (t) => t.dueDate && t.dueDate < todayKey(),
    ).length;
    const dueToday = open.filter((t) => t.dueDate === todayKey()).length;
    const actions: AssistantAction[] = [];
    if (overdue > 0) {
      actions.push({
        label: this.sayText("Move overdue to today", "انقل المتأخر لليوم"),
        command: this.sayText(
          "move all overdue to today",
          "انقل كل المتأخر لليوم",
        ),
        kind: "primary",
      });
    }
    actions.push({
      label: this.sayText("Plan my day", "رتب يومي"),
      command: this.sayText("plan my day", "رتب يومي"),
    });

    this.say(
      "bot",
      this.sayText(
        `You have ${open.length} open task${open.length === 1 ? "" : "s"} and ${done.length} completed. About ${fmtMinutes(totalMinutes)} remaining · ${urgent} high-priority, ${dueToday} due today, ${overdue} overdue.`,
        `لديك ${open.length} مهمة مفتوحة و${done.length} مكتملة. المتبقي نحو ${fmtMinutes(totalMinutes, true)} · ${urgent} عالية الأولوية، ${dueToday} اليوم، ${overdue} متأخرة.`,
      ),
      actions,
    );
  }

  private showProgress(): void {
    const d = this.deps.getData();
    const today = todayKey();
    const completedToday = d.tasks.filter(
      (t) => t.completed && t.completedAt && t.completedAt.slice(0, 10) === today,
    ).length;
    const focusTodayMin = d.sessions
      .filter((s) => s.date === today && s.mode === "focus")
      .reduce((sum, s) => sum + (Number(s.durationMin) || 0), 0);
    const focusTarget = d.preferences.dailyFocusTarget || 120;
    const habitsTotal = d.habits.length;
    const habitsDoneToday = d.habits.filter((h) =>
      (h.completedDates || []).includes(today),
    ).length;
    const prayersDoneToday = new Set(d.prayedByDate?.[today] || []).size;
    const level = Math.floor((d.xp || 0) / 250) + 1;

    const lines = [
      this.sayText(
        `Today's progress · Level ${level} (${d.xp || 0} XP)`,
        `إنجازك اليوم · المستوى ${level} (${d.xp || 0} نقطة)`,
      ),
      this.sayText(
        `• Tasks completed today: ${completedToday}`,
        `• مهام مكتملة اليوم: ${completedToday}`,
      ),
      this.sayText(
        `• Focus time: ${fmtMinutes(focusTodayMin)} / ${fmtMinutes(focusTarget)}`,
        `• وقت التركيز: ${fmtMinutes(focusTodayMin, true)} / ${fmtMinutes(focusTarget, true)}`,
      ),
    ];
    if (habitsTotal > 0) {
      lines.push(
        this.sayText(
          `• Habits: ${habitsDoneToday}/${habitsTotal} done today`,
          `• العادات: ${habitsDoneToday}/${habitsTotal} اليوم`,
        ),
      );
    }
    if (this.islamicOn()) {
      lines.push(
        this.sayText(
          `• Prayers logged: ${prayersDoneToday}/5`,
          `• الصلوات المسجلة: ${prayersDoneToday}/5`,
        ),
      );
    }

    this.say("bot", lines.join("\n"), [
      ...(this.deps.goToView
        ? [
            {
              label: this.sayText("Open Progress", "عرض الإحصائيات"),
              action: "go-analytics" as const,
            },
          ]
        : []),
      {
        label: this.sayText("Start focus", "ابدأ التركيز"),
        command: this.sayText("start focus", "ابدأ التركيز"),
        kind: "primary",
      },
    ]);
  }

  private showAllPrayers(): void {
    if (!this.islamicOn()) {
      this.say(
        "bot",
        this.sayText(
          "Islamic mode is turned off in Preferences, so prayer times are hidden. You can re-enable it anytime in Settings.",
          "الوضع الإسلامي متوقف في الإعدادات، لذلك مواقيت الصلاة مخفية. يمكنك تفعيله في أي وقت من الإعدادات.",
        ),
      );
      return;
    }
    const p = this.deps.getPrayers();
    const today = todayKey();
    const logged = new Set(this.deps.getData().prayedByDate?.[today] || []);
    const row = (key: PrayerKey, label: string, time: string) =>
      `${logged.has(key) ? "✓" : "○"} ${label} · ${time}`;

    const lines = [
      this.sayText(
        `Prayer times today (${logged.size}/5 logged):`,
        `مواقيت الصلاة اليوم (${logged.size}/5 مسجلة):`,
      ),
      row("fajr", this.sayText("Fajr", "الفجر"), p.fajr),
      `  ${this.sayText("Sunrise", "الشروق")} · ${p.sunrise}`,
      row("dhuhr", this.sayText("Dhuhr", "الظهر"), p.dhuhr),
      row("asr", this.sayText("Asr", "العصر"), p.asr),
      row("maghrib", this.sayText("Maghrib", "المغرب"), p.maghrib),
      row("isha", this.sayText("Isha", "العشاء"), p.isha),
      this.sayText(
        `Next: ${p.nextPrayer.label} at ${p.nextPrayer.time} (in ${formatCountdown(p.nextPrayer.minutesUntil)}).`,
        `القادمة: ${p.nextPrayer.labelAr} الساعة ${p.nextPrayer.time} (بعد ${formatCountdown(p.nextPrayer.minutesUntil, true)}).`,
      ),
    ];

    const nextUnlogged = (["fajr", "dhuhr", "asr", "maghrib", "isha"] as PrayerKey[]).find(
      (k) => !logged.has(k),
    );
    const actions: AssistantAction[] = [];
    if (nextUnlogged && this.deps.togglePrayerLogged) {
      const label = formatPrayerLabel(nextUnlogged, this.isAr());
      actions.push({
        label: this.sayText(`Log ${label}`, `سجل ${label}`),
        command: this.sayText(`I prayed ${label}`, `صليت ${label}`),
        kind: "primary",
      });
    }
    this.say("bot", lines.join("\n"), actions);
  }

  private showSpecificPrayer(key: PrayerKey): void {
    if (!this.islamicOn()) {
      this.say(
        "bot",
        this.sayText(
          "Islamic mode is turned off in Preferences, so prayer times are hidden.",
          "الوضع الإسلامي متوقف في الإعدادات، لذلك مواقيت الصلاة مخفية.",
        ),
      );
      return;
    }
    const p = this.deps.getPrayers();
    const label = formatPrayerLabel(key, this.isAr());
    const time = p[key];
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const pMin = parseHHMM(time);
    const logged = new Set(this.deps.getData().prayedByDate?.[todayKey()] || []).has(key);

    let timing = "";
    if (pMin !== null) {
      if (pMin > nowMin) {
        timing = this.sayText(
          ` (in ${formatCountdown(pMin - nowMin)})`,
          ` (بعد ${formatCountdown(pMin - nowMin, true)})`,
        );
      } else {
        timing = this.sayText(" (passed today)", " (دخل وقتها)");
      }
    }

    const actions: AssistantAction[] = [];
    if (!logged && this.deps.togglePrayerLogged) {
      actions.push({
        label: this.sayText(`I prayed ${label}`, `صليت ${label}`),
        command: this.sayText(`I prayed ${label}`, `صليت ${label}`),
        kind: "primary",
      });
    }
    actions.push({
      label: this.sayText("All prayers", "كل المواقيت"),
      command: this.sayText("all prayers", "مواقيت الصلاة"),
    });

    this.say(
      "bot",
      this.sayText(
        `${label} is at ${time}${timing}.${logged ? " Already logged today ✓" : ""}`,
        `صلاة ${label} الساعة ${time}${timing}.${logged ? " مسجلة اليوم ✓" : ""}`,
      ),
      actions,
    );
  }

  private logPrayer(key: PrayerKey): boolean {
    if (!this.islamicOn()) {
      this.say(
        "bot",
        this.sayText(
          "Islamic mode is turned off in Preferences.",
          "الوضع الإسلامي متوقف في الإعدادات.",
        ),
      );
      return true;
    }
    if (!this.deps.togglePrayerLogged) return false;
    const today = todayKey();
    const label = formatPrayerLabel(key, this.isAr());
    const already = new Set(this.deps.getData().prayedByDate?.[today] || []);
    if (already.has(key)) {
      this.say(
        "bot",
        this.sayText(
          `${label} is already logged for today (${already.size}/5).`,
          `صلاة ${label} مسجلة بالفعل اليوم (${already.size}/5).`,
        ),
      );
      return true;
    }
    this.snapshot();
    this.deps.togglePrayerLogged(today, key);
    const count = already.size + 1;
    this.say(
      "bot",
      this.sayText(
        `Logged ${label} (${count}/5 prayers today). May it be accepted.`,
        `تم تسجيل صلاة ${label} (${count}/5 صلوات اليوم). تقبّل الله منك.`,
      ),
      [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
    );
    return true;
  }

  private showHabits(): void {
    const habits = this.deps.getData().habits || [];
    const today = todayKey();
    if (!habits.length) {
      this.say(
        "bot",
        this.sayText(
          "You don't have any habits yet. Say “add habit read 10 pages” to start one.",
          "ليس لديك عادات بعد. اكتب «أضف عادة قراءة 10 صفحات» لبدء عادة جديدة.",
        ),
      );
      return;
    }
    const lines = habits.slice(0, 15).map((h) => {
      const done = (h.completedDates || []).includes(today);
      const streak = safeHabitStreak(h, today);
      const name = this.isAr() ? h.nameAr || h.name : h.name;
      const streakNote = streak > 0 ? this.sayText(` · ${streak}d streak`, ` · سلسلة ${streak} يوم`) : "";
      return `${done ? "✓" : "○"} ${name}${streakNote}`;
    });
    const doneCount = habits.filter((h) =>
      (h.completedDates || []).includes(today),
    ).length;
    const firstOpen = habits.find(
      (h) => !(h.completedDates || []).includes(today),
    );
    const actions: AssistantAction[] = [];
    if (firstOpen && this.deps.toggleHabitDate) {
      const name = this.isAr() ? firstOpen.nameAr || firstOpen.name : firstOpen.name;
      actions.push({
        label: this.sayText(`Check “${name.slice(0, 18)}”`, `تم «${name.slice(0, 16)}»`),
        command: this.sayText(`done habit ${firstOpen.name}`, `عملت عادة ${name}`),
        kind: "primary",
      });
    }
    if (this.deps.goToView) {
      actions.push({
        label: this.sayText("Open Habits", "فتح العادات"),
        action: "go-habits",
      });
    }
    this.say(
      "bot",
      this.sayText(
        `Habits today (${doneCount}/${habits.length}):\n`,
        `عاداتك اليوم (${doneCount}/${habits.length}):\n`,
      ) + lines.join("\n"),
      actions,
    );
  }

  private completeHabit(query: string): boolean {
    if (!this.deps.toggleHabitDate) return false;
    const matches = this.matchHabit(query);
    if (!matches.length) {
      this.say(
        "bot",
        this.sayText(
          "I couldn't find that habit. Say “show my habits” to see the list.",
          "لم أجد هذه العادة. اكتب «عاداتي» لعرض القائمة.",
        ),
        [
          {
            label: this.sayText("Show habits", "عاداتي"),
            command: this.sayText("show my habits", "عاداتي"),
          },
        ],
      );
      return true;
    }
    const habit = matches[0];
    const today = todayKey();
    const label = this.isAr() ? habit.nameAr || habit.name : habit.name;
    if ((habit.completedDates || []).includes(today)) {
      this.say(
        "bot",
        this.sayText(
          `“${label}” is already checked off for today.`,
          `عادة «${label}» مسجلة بالفعل اليوم.`,
        ),
      );
      return true;
    }
    this.snapshot();
    this.deps.toggleHabitDate(habit.id, today);
    const updatedHabit = {
      ...habit,
      completedDates: [...(habit.completedDates || []), today],
    };
    const streak = safeHabitStreak(updatedHabit, today);
    this.say(
      "bot",
      this.sayText(
        `Checked off “${label}” for today${streak > 1 ? ` · ${streak}-day streak!` : "."}`,
        `تم تسجيل عادة «${label}» اليوم${streak > 1 ? ` · سلسلة ${streak} يوم!` : "."}`,
      ),
      [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
    );
    return true;
  }

  private handleNoteAdd(text: string): boolean {
    if (typeof window === "undefined") {
      this.say("bot", this.sayText("Quick notes are saved in the browser drawer.", "الملاحظات السريعة تُحفظ داخل التطبيق."));
      return true;
    }
    const created = addQuickNoteItem(text);
    if (!created) {
      this.say(
        "bot",
        this.sayText(
          "What would you like me to jot down? Example: “note: ask mentor about thesis outline”.",
          "ماذا تريد أن أدون؟ مثال: «ملاحظة: راجع خطة البحث مع المشرف».",
        ),
      );
      return true;
    }
    this.say(
      "bot",
      this.sayText(
        `Saved to Quick Notes: “${created.text}”.`,
        `تم الحفظ في الملاحظات السريعة: «${created.text}».`,
      ),
      this.deps.openQuickNotes
        ? [
            {
              label: this.sayText("Open Notes", "فتح الملاحظات"),
              action: "open-notes",
            },
          ]
        : undefined,
    );
    return true;
  }

  private handleShowNotes(): void {
    const store = loadQuickNotesStore();
    const items = sortQuickNotes(store.items);
    if (!items.length) {
      this.say(
        "bot",
        this.sayText(
          "Your Quick Notes list is empty. Say “note: ...” to save something.",
          "قائمة الملاحظات السريعة فارغة. اكتب «ملاحظة: ...» لحفظ أي فكرة.",
        ),
      );
      return;
    }
    const lines = items.slice(0, 8).map((n, i) => `${n.pinned ? "★" : `${i + 1}.`} ${n.text}`);
    this.say(
      "bot",
      this.sayText(`Quick Notes (${items.length}):\n`, `الملاحظات السريعة (${items.length}):\n`) +
        lines.join("\n"),
      this.deps.openQuickNotes
        ? [
            {
              label: this.sayText("Open Notes", "فتح الملاحظات"),
              action: "open-notes",
            },
          ]
        : undefined,
    );
  }

  private runAutoSchedule(dateISO?: string): void {
    const target = dateISO || this.deps.getSelectedDate() || todayKey();
    if (!this.deps.autoScheduleDay) {
      this.briefing();
      return;
    }
    const unscheduled = this.openTasks().filter(
      (t) => t.dueDate === target && !t.startTime,
    );
    if (!unscheduled.length) {
      this.say(
        "bot",
        this.sayText(
          `All open tasks on ${this.fmtDate(target)} already have scheduled times.`,
          `كل المهام المفتوحة في ${this.fmtDate(target)} لديها مواعيد بالفعل.`,
        ),
      );
      return;
    }
    this.snapshot();
    const result = this.deps.autoScheduleDay(target);
    this.deps.onSelectDate(target);
    if (!result.placed.length) {
      this.say(
        "bot",
        this.sayText(
          `I couldn't find enough open room on ${this.fmtDate(target)}. Consider moving a task to tomorrow.`,
          `لم أجد وقتاً كافياً متاحاً في ${this.fmtDate(target)}. يمكنك نقل مهمة إلى بكرة.`,
        ),
      );
      return;
    }
    const preview = result.placed
      .slice(0, 6)
      .map((p) => `• ${p.time} — ${p.title}`)
      .join("\n");
    const extra =
      result.skipped > 0
        ? this.sayText(
            `\n(${result.skipped} task(s) didn't fit today.)`,
            `\n(${result.skipped} مهمة لم تتسع لها ساعات اليوم.)`,
          )
        : "";
    this.say(
      "bot",
      this.sayText(
        `Scheduled ${result.placed.length} task(s) for ${this.fmtDate(target)}:\n${preview}${extra}`,
        `تمت جدولة ${result.placed.length} مهمة في ${this.fmtDate(target)}:\n${preview}${extra}`,
      ),
      [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
    );
  }

  private nextTask(): void {
    // Combine smart ranking with upcoming fixed blocks so urgent/overdue work isn't hidden.
    const ranked = this.rank();
    const now = new Date();
    const key = todayKey();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const upcoming = this.buildScheduleBlocks().filter(
      (b) => b.key === key && b.task.startTime && b.to > nowMin && b.from <= nowMin + 90,
    );

    if (upcoming.length) {
      const b = upcoming[0];
      this.state.lastTaskId = b.task.id;
      this.persistState();
      const soon = b.from <= nowMin
        ? this.sayText("happening now", "الآن")
        : this.sayText(`at ${toTime(b.from)}`, `الساعة ${toTime(b.from)}`);
      this.say(
        "bot",
        this.sayText(
          `Up next: “${b.task.title}” (${soon}, ${fmtMinutes(b.to - b.from)}).`,
          `المهمة القادمة: «${b.task.title}» (${soon}، ${fmtMinutes(b.to - b.from, true)}).`,
        ),
        this.suggestionActions(b.task),
      );
      return;
    }

    if (ranked.length) {
      this.recommend();
      return;
    }

    this.say(
      "bot",
      this.sayText(
        "You have no open tasks right now. Enjoy the clear space or add something new.",
        "لا توجد مهام مفتوحة الآن. وقتك صافٍ أو يمكنك إضافة مهمة جديدة.",
      ),
    );
  }

  private suggestionActions(task: TaskItem): AssistantAction[] {
    return [
      {
        label: this.sayText("Start focus", "ابدأ التركيز"),
        action: "focus-task",
        taskId: task.id,
        kind: "primary",
      },
      {
        label: this.sayText("Mark done", "تمت"),
        command: this.sayText(`finished ${task.title}`, `خلصت ${task.title}`),
      },
      {
        label: this.sayText("Something else", "حاجة تانية"),
        command: this.sayText("something else", "حاجة تانية"),
      },
      {
        label: this.sayText("Why?", "ليه؟"),
        command: this.sayText("why", "ليه"),
      },
    ];
  }

  private insights(): void {
    const open = this.openTasks();
    const overdue = open.filter((t) => t.dueDate && t.dueDate < todayKey());
    const today = this.scheduleBlocksForDay(todayKey());
    const collisions = today.filter((b) => b.overlap);
    const risk = this.atRisk();
    const unscheduledToday = open.filter(
      (t) => t.dueDate === todayKey() && !t.startTime,
    );
    const total = open.reduce((n, t) => n + (Number(t.durationMin) || 0), 0);
    const lines: string[] = [];
    if (overdue.length) {
      lines.push(
        this.sayText(
          `${overdue.length} overdue task(s): ${overdue.slice(0, 4).map((t) => t.title).join(", ")}${overdue.length > 4 ? "…" : ""}.`,
          `لديك ${overdue.length} مهمة متأخرة: ${overdue.slice(0, 4).map((t) => t.title).join("، ")}${overdue.length > 4 ? "…" : ""}.`,
        ),
      );
    }
    if (collisions.length) {
      lines.push(
        this.sayText(
          `${collisions.length} fixed-time task(s) overlap today.`,
          `هناك ${collisions.length} مهام ذات مواعيد ثابتة متعارضة اليوم.`,
        ),
      );
    }
    if (risk.length) {
      lines.push(
        this.sayText(
          `Tight fit inside working hours: ${risk.slice(0, 4).map((t) => t.title).join(", ")}.`,
          `قد لا تتسع ساعات العمل لهذه المهام: ${risk.slice(0, 4).map((t) => t.title).join("، ")}.`,
        ),
      );
    }
    if (total > 8 * 60) {
      lines.push(
        this.sayText(
          `Open workload is ${fmtMinutes(total)}. Consider splitting large tasks or shifting low-priority items.`,
          `إجمالي العمل المفتوح ${fmtMinutes(total, true)}. فكّر في تقسيم المهام الكبيرة أو تأجيل الأقل أولوية.`,
        ),
      );
    }
    if (!lines.length) {
      lines.push(
        this.sayText(
          "No obvious scheduling problems found. Your day looks well balanced.",
          "لا توجد تعارضات واضحة في الجدول. يومك متوازن.",
        ),
      );
    }
    const actions: AssistantAction[] = [];
    if (unscheduledToday.length && this.deps.autoScheduleDay) {
      actions.push({
        label: this.sayText("Auto-schedule today", "جدولة اليوم تلقائياً"),
        action: "auto-schedule",
        kind: "primary",
      });
    }
    if (overdue.length) {
      actions.push({
        label: this.sayText("Move overdue to today", "انقل المتأخر لليوم"),
        command: this.sayText(
          "move all overdue to today",
          "انقل كل المتأخر لليوم",
        ),
      });
    }
    this.say("bot", lines.join("\n"), actions);
  }

  private showDay(key: string): void {
    const blocks = this.scheduleBlocksForDay(key);
    const unscheduledCount = this.openTasks().filter(
      (t) => t.dueDate === key && !t.startTime,
    ).length;
    if (!blocks.length) {
      this.say(
        "bot",
        this.sayText(
          `${this.fmtDate(key)} has no scheduled tasks.`,
          `لا توجد مهام مجدولة في ${this.fmtDate(key)}.`,
        ),
      );
      return;
    }
    const actions: AssistantAction[] = [];
    if (unscheduledCount > 0 && this.deps.autoScheduleDay) {
      actions.push({
        label: this.sayText(`Auto-schedule (${unscheduledCount})`, `جدولة تلقائية (${unscheduledCount})`),
        command: this.sayText(`auto-schedule ${key}`, `جدولة تلقائية ${key}`),
        kind: "primary",
      });
    }
    this.say(
      "bot",
      this.fmtDate(key) +
        "\n" +
        blocks
          .map(
            (b) =>
              `• ${toTime(b.from)}–${toTime(b.to)}  ${b.task.title}${b.task.startTime ? "" : this.sayText(" (flex)", " (مرنة)")}`,
          )
          .join("\n"),
      actions,
    );
    if (blocks[0]) {
      this.state.lastTaskId = blocks[0].task.id;
      this.persistState();
    }
  }

  private parseTargetDate(text: string): string {
    const p = parseTaskInput(
      text,
      undefined,
      this.islamicOn() ? this.deps.getPrayers() : undefined,
    );
    if (p.on || p.deadline) return p.on || p.deadline || "";
    const n = clean(text);
    const has = (list: string) =>
      new RegExp(`(?:^| )(?:${list})(?= |$)`).test(n);
    if (has("day after tomorrow|بعد بكره|بعد غد"))
      return addDaysKey(todayKey(), 2);
    if (has("tomorrow|tmrw|tmr|بكره|غدا|غد"))
      return addDaysKey(todayKey(), 1);
    if (has("today|tonight|اليوم|النهارده")) return todayKey();
    return "";
  }

  private shiftTaskTime(text: string): boolean {
    const t = this.referencedTask(text);
    if (!t) return true;
    const earlier = /\b(?:earlier|back|pull up|forward)\b|قدم|بدري|ابكر|أبكر/i.test(text);
    const parsed = parseTaskInput(text);
    const delta = (parsed.minutes ?? 30) * (earlier ? -1 : 1);
    const baseMin = parseHHMM(t.startTime) ?? 9 * 60;
    const nextTime = toTime(Math.max(0, Math.min(23 * 60 + 55, baseMin + delta)));
    this.snapshot();
    this.deps.updateTask(t.id, {
      startTime: nextTime,
      dueDate: t.dueDate || todayKey(),
    });
    this.state.lastTaskId = t.id;
    this.persistState();
    this.say(
      "bot",
      this.sayText(
        `Shifted “${t.title}” ${earlier ? "earlier" : "later"} to ${nextTime}.`,
        `تم تعديل وقت «${t.title}» إلى الساعة ${nextTime}.`,
      ),
      [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
    );
    return true;
  }

  private moveTask(text: string): boolean {
    const t = this.referencedTask(text);
    if (!t) return true;
    const parsed = parseTaskInput(
      text,
      undefined,
      this.islamicOn() ? this.deps.getPrayers() : undefined,
    );
    const date = this.parseTargetDate(text);
    const hasTime = parsed.got.at;
    if (
      !date &&
      !hasTime &&
      !/(postpone|delay|اجل|أجل|بكره|غدا|tomorrow)/i.test(text)
    ) {
      this.say(
        "bot",
        this.sayText(
          `Where should I move “${t.title}”? Try “move it to tomorrow” or “move it to Friday at 5pm”.`,
          `إلى متى أنقل «${t.title}»؟ مثال: «انقلها لبكرة» أو «انقلها للجمعة الساعة 5».`,
        ),
        [
          {
            label: this.sayText("Tomorrow", "بكرة"),
            command: this.sayText(`move it to tomorrow`, `انقلها لبكرة`),
            kind: "primary",
          },
          {
            label: this.sayText("Later (+30m)", "أجّل 30 د"),
            command: this.sayText("shift it later 30 minutes", "أجلها 30 دقيقة"),
          },
        ],
      );
      return true;
    }
    this.snapshot();
    let targetDate = date;
    if (hasTime) {
      targetDate = date || t.dueDate || todayKey();
      this.deps.updateTask(t.id, { startTime: parsed.at, dueDate: targetDate });
    } else if (date) {
      this.deps.updateTask(t.id, { dueDate: date });
    } else {
      targetDate = addDaysKey(todayKey(), 1);
      this.deps.updateTask(t.id, { dueDate: targetDate });
    }
    this.state.lastTaskId = t.id;
    this.persistState();
    if (targetDate) this.deps.onSelectDate(targetDate);
    this.say(
      "bot",
      this.sayText(`Moved “${t.title}”`, `تم نقل «${t.title}»`) +
        (targetDate ? " " + this.fmtDate(targetDate) : "") +
        (hasTime && parsed.at ? ` · ${parsed.at}` : "") +
        ".",
      [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
    );
    return true;
  }

  private changeTask(text: string): boolean {
    const t = this.referencedTask(text);
    if (!t) return true;

    const rename =
      text.match(/^(?:call|name)\s+(?:it|that|this)\s+(.+)$/i) ||
      text.match(/^(?:rename|retitle)\s+(?:it|that|this)\s+(?:to|as)\s+(.+)$/i) ||
      text.match(/^(?:سميها|سمّيها|سميه|خلي اسمها)\s+(.+)$/iu);
    if (rename?.[1]?.trim()) {
      const title = rename[1].trim().replace(/[.!?؟]+$/, "");
      const oldTitle = t.title;
      this.snapshot();
      this.deps.updateTask(t.id, { title, category: detectCategory(title) });
      this.state.lastTaskId = t.id;
      this.persistState();
      this.say(
        "bot",
        this.sayText(
          `Renamed “${oldTitle}” to “${title}”.`,
          `تم تغيير اسم «${oldTitle}» إلى «${title}».`,
        ),
        [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
      );
      return true;
    }

    const p = parseTaskInput(
      text,
      undefined,
      this.islamicOn() ? this.deps.getPrayers() : undefined,
    );
    const patch: Partial<TaskItem> = {};
    const changedLabels: string[] = [];

    if (p.got.minutes && p.minutes) {
      patch.durationMin = p.minutes;
      changedLabels.push(fmtMinutes(p.minutes, this.isAr()));
    }
    if (p.got.priority && p.priority) {
      patch.priority = p.priority;
      changedLabels.push(
        this.sayText(
          `${p.priority} priority`,
          p.priority === "high" ? "أولوية عالية" : p.priority === "low" ? "أولوية منخفضة" : "أولوية متوسطة",
        ),
      );
    }
    const date = this.parseTargetDate(text);
    if (date) {
      patch.dueDate = date;
      changedLabels.push(this.fmtDate(date));
    }
    if (p.got.at && p.at) {
      patch.startTime = p.at;
      changedLabels.push(p.at);
    }
    if (p.got.repeat && p.repeat) {
      patch.repeat = p.repeat;
      changedLabels.push(p.repeat);
    }

    if (!changedLabels.length) {
      this.say(
        "bot",
        this.sayText(
          `What should I change about “${t.title}”? Try “make it 90 minutes”, “set it high priority”, or “move it to Friday”.`,
          `ماذا تريد أن أغيّر في «${t.title}»؟ جرّب «اجعلها 90 دقيقة» أو «أولوية عالية» أو «انقلها للجمعة».`,
        ),
      );
      return true;
    }
    this.snapshot();
    this.deps.updateTask(t.id, patch);
    this.state.lastTaskId = t.id;
    this.persistState();
    this.say(
      "bot",
      this.sayText(
        `Updated “${t.title}” · ${changedLabels.join(", ")}.`,
        `تم تحديث «${t.title}» · ${changedLabels.join("، ")}.`,
      ),
      [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
    );
    return true;
  }

  private addHabitFromText(text: string): boolean {
    const m =
      text.match(
        /(?:add|create|new|أضف|اضف|ضيف|انشئ|إنشاء)\s+(?:a\s+)?(?:new\s+)?(?:habit|عادة|عاده)\s*:?[\s-]*(.+)$/iu,
      ) || text.match(/^(?:عادة|عاده|habit)\s*:?\s+(.+)$/iu);
    if (!m || !m[1].trim()) return false;
    let name = m[1].trim().replace(/[.؟?]+$/, "");
    let targetPerWeek = 7;
    const freq = name.match(/(\d)\s*(?:x|times?)\s*(?:a|per)\s*week|(\d)\s*مرات\s*(?:في\s*)?(?:الاسبوع|الأسبوع)/i);
    if (freq) {
      const val = Number(freq[1] || freq[2]);
      if (val >= 1 && val <= 7) targetPerWeek = val;
      name = name.replace(freq[0], "").trim();
    }
    if (!name) return false;
    const lists = this.deps.getData().habitLists;
    const listId = lists[0]?.id || "general";
    const cat = detectCategory(name);
    this.snapshot();
    this.deps.addHabit(name, name, cat, targetPerWeek, listId, cat === "spiritual");
    this.say(
      "bot",
      this.sayText(
        `Added habit “${name}” (${targetPerWeek}x/week).`,
        `تمت إضافة العادة «${name}» (${targetPerWeek} مرات أسبوعياً).`,
      ),
      [
        { label: this.sayText("Show habits", "عاداتي"), command: this.sayText("show my habits", "عاداتي") },
        { label: this.sayText("Undo", "تراجع"), action: "undo" },
      ],
    );
    return true;
  }

  private daysLeft(t: TaskItem): number | null {
    if (!t.dueDate) return null;
    return Math.round(
      (dateFromKey(t.dueDate).getTime() - dateFromKey(todayKey()).getTime()) /
        864e5,
    );
  }

  private rank(pool: TaskItem[] = this.openTasks()): RankedTask[] {
    return pool
      .map((t) => {
        const d = this.daysLeft(t);
        const why: string[] = [];
        const pVal = t.priority === "high" ? 3 : t.priority === "low" ? 1 : 2;
        let score = pVal * 15;
        if (d !== null) {
          score += d < 0 ? 100 : Math.max(0, 70 - d * 10);
          why.push(
            d < 0
              ? this.sayText(`${-d} day(s) overdue`, `متأخرة ${-d} يوم`)
              : d === 0
                ? this.sayText("due today", "موعدها اليوم")
                : this.sayText(`due in ${d} day(s)`, `موعدها بعد ${d} يوم`),
          );
        }
        if (t.priority === "high")
          why.push(this.sayText("high priority", "أولوية عالية"));
        return { t, score, why: why.join(this.sayText(", ", "، ")) };
      })
      .sort((a, b) => b.score - a.score);
  }

  private formatLine(r: RankedTask): string {
    return `• ${r.t.title} (${fmtMinutes(r.t.durationMin || 30, this.isAr())}${r.why ? " · " + r.why : ""})`;
  }

  private atRisk(): TaskItem[] {
    const blocks = this.buildScheduleBlocks();
    const today = todayKey();
    return this.openTasks()
      .filter((t) => t.dueDate && t.dueDate >= today)
      .filter((t) => {
        const assigned = blocks.filter((b) => b.task.id === t.id);
        return (
          !assigned.length || assigned.some((b) => b.outsideHours || b.overlap)
        );
      });
  }

  private recommend(minutes?: number, skip: string[] = []): boolean {
    this.state.minutes = minutes;
    this.state.skipped = skip;
    const all = this.rank().filter((r) => !skip.includes(r.t.id));
    if (!all.length && skip.length) {
      this.say(
        "bot",
        this.sayText(
          "That was every open task you have.",
          "هذه كل المهام المفتوحة لديك.",
        ),
      );
      return true;
    }
    if (!all.length) {
      this.say(
        "bot",
        this.sayText("Nothing is open. You're clear.", "لا توجد مهام مفتوحة."),
      );
      return true;
    }
    const best = (
      minutes ? all.filter((r) => (r.t.durationMin || 30) <= minutes) : all
    )[0];
    const pick = best || all[0];
    this.state.suggested = pick;
    this.state.lastTaskId = pick.t.id;
    this.persistState();
    const head = !best
      ? this.sayText(
          `Nothing fits fully in ${fmtMinutes(minutes || 30)}. Start with this one:`,
          `لا توجد مهمة تكتمل في ${fmtMinutes(minutes || 30, true)}. ابدأ بهذه:`,
        )
      : this.sayText("I'd start with this:", "أقترح أن تبدأ بهذه:");
    this.say("bot", head + "\n" + this.formatLine(pick), this.suggestionActions(pick.t));
    return true;
  }

  private briefing(): boolean {
    const today = todayKey();
    const open = this.openTasks();
    const top = this.rank().slice(0, 3);
    const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
    const unscheduledToday = open.filter(
      (t) => t.dueDate === today && !t.startTime,
    );
    const risk = this.atRisk();

    if (!top.length) {
      this.say(
        "bot",
        this.sayText(
          "Your plate is clear today. Add a task or focus on a habit.",
          "يومك صافٍ الآن. أضف مهمة جديدة أو ركّز على عاداتك.",
        ),
      );
      return true;
    }
    const lines = [
      this.sayText("Focus on these today:", "ركّز على هذه اليوم:"),
      ...top.map((r) => this.formatLine(r)),
    ];
    if (overdue.length) {
      lines.push(
        this.sayText(
          `• ${overdue.length} overdue task(s) need attention.`,
          `• لديك ${overdue.length} مهمة متأخرة تحتاج متابعة.`,
        ),
      );
    }
    if (unscheduledToday.length) {
      lines.push(
        this.sayText(
          `• ${unscheduledToday.length} task(s) today have no set time yet.`,
          `• ${unscheduledToday.length} مهمة اليوم بدون وقت محدد بعد.`,
        ),
      );
    }
    if (risk.length) {
      lines.push(
        this.sayText("Tight fit: ", "الوقت ضيق لـ: ") +
          risk
            .slice(0, 3)
            .map((t) => t.title)
            .join(this.sayText(", ", "، ")),
      );
    }
    if (this.islamicOn()) {
      const p = this.deps.getPrayers();
      lines.push(
        this.sayText(
          `Next prayer: ${p.nextPrayer.label} at ${p.nextPrayer.time} (in ${formatCountdown(p.nextPrayer.minutesUntil)}).`,
          `الصلاة القادمة: ${p.nextPrayer.labelAr} الساعة ${p.nextPrayer.time} (بعد ${formatCountdown(p.nextPrayer.minutesUntil, true)}).`,
        ),
      );
    }

    const actions: AssistantAction[] = [];
    if (unscheduledToday.length && this.deps.autoScheduleDay) {
      actions.push({
        label: this.sayText(`Auto-schedule (${unscheduledToday.length})`, `جدولة تلقائية (${unscheduledToday.length})`),
        action: "auto-schedule",
        kind: "primary",
      });
    } else if (top[0]) {
      actions.push({
        label: this.sayText("Start top task", "ابدأ المهمة الأهم"),
        action: "focus-task",
        taskId: top[0].t.id,
        kind: "primary",
      });
    }
    if (overdue.length) {
      actions.push({
        label: this.sayText("Move overdue to today", "انقل المتأخر لليوم"),
        command: this.sayText(
          "move all overdue to today",
          "انقل كل المتأخر لليوم",
        ),
      });
    }
    this.say("bot", lines.join("\n"), actions);
    return true;
  }

  private smart(raw: string): boolean {
    const x = clean(raw)
      .replace(/(half an hour|نص ساعه|نصف ساعه)/, "30 minutes")
      .replace(/(quarter hour|ربع ساعه)/, "15 minutes")
      .replace(/(an hour|عندي ساعه|معايا ساعه)$/, (m) =>
        /^an/.test(m) ? "1 hour" : m.replace("ساعه", "1 ساعه"),
      );
    let m: RegExpMatchArray | null;

    // Follow-ups on suggested task
    const last = this.state.suggested;
    if (
      last &&
      /^(something else|another( one)?|not that( one)?|skip( it)?|no the other one|the other one|حاجه تانيه|غيرها|مش دي|اقتراح تاني)$/.test(
        x,
      )
    ) {
      return this.recommend(this.state.minutes, [
        ...this.state.skipped,
        last.t.id,
      ]);
    }
    if (
      last &&
      /^(why|why that( one)?|why did you (choose|pick) that( one)?|why this( one)?|ليه|اشمعنا|اشمعني)$/.test(
        x,
      )
    ) {
      this.say(
        "bot",
        this.sayText(
          `“${last.t.title}” ranks first among the tasks I considered: ${last.why || "nothing more urgent is open"}.`,
          `«${last.t.title}» الأولى بين المهام التي قارنتها: ${last.why || "لا يوجد ما هو أعجل"}.`,
        ),
        this.suggestionActions(last.t),
      );
      return true;
    }

    // Weekly view
    if (
      /^((what s|what is|show( me)?) )?(due |my )?this week$|^(المطلوب |ايه )?الاسبوع ده$/.test(
        x,
      )
    ) {
      const week = this.openTasks()
        .filter((t) => {
          const dl = this.daysLeft(t);
          return t.dueDate && dl !== null && dl <= 7;
        })
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      this.listTasks(
        week,
        this.sayText(
          "Due in the next 7 days (including overdue):",
          "المطلوب خلال 7 أيام (مع المتأخر):",
        ),
      );
      return true;
    }

    // Rename
    if (
      (m = raw.match(
        /^(?:rename|retitle|غير اسم|غيّر اسم)\s+(.+?)\s+(?:to|as|إلى|الى|لـ)\s+(.+)$/i,
      ))
    ) {
      const t = this.referencedTask(m[1]);
      if (!t) return true;
      this.snapshot();
      const old = t.title;
      const nextTitle = m[2].trim().replace(/[.!?؟]+$/, "");
      this.deps.updateTask(t.id, { title: nextTitle, category: detectCategory(nextTitle) });
      this.state.lastTaskId = t.id;
      this.persistState();
      this.say(
        "bot",
        this.sayText(
          `Renamed “${old}” to “${nextTitle}”.`,
          `تم تغيير اسم «${old}» إلى «${nextTitle}».`,
        ),
        [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
      );
      return true;
    }

    // Aliases
    if (
      (m = raw.match(
        /^(?:when i say|لما اقول|لما أقول)\s+(.+?)\s+(?:i mean|قصدي|اقصد|أقصد)\s+(.+)$/i,
      ))
    ) {
      const t = this.chooseTask(m[2]);
      if (!t) return true;
      this.state.aliases[clean(m[1])] = clean(t.title);
      this.persistState();
      this.say(
        "bot",
        this.sayText(
          `Got it: “${m[1]}” means “${t.title}”.`,
          `تمام: «${m[1]}» تعني «${t.title}».`,
        ),
      );
      return true;
    }

    // Available-time recommendation
    if (
      (m = x.match(
        /(?:i (?:only )?(?:have|got)|only have|عندي|معايا|فاضي) (\d+) ?(min|mins|minute|minutes|hour|hours|دقيقه|دقايق|ساعه|ساعات)(?: |$)/,
      ))
    ) {
      return this.recommend(Number(m[1]) * (/^(hour|ساع)/.test(m[2]) ? 60 : 1));
    }
    if (/^(i don t know what to do|i have no idea where to start|where do i even start|مش عارف ابدا بايه)$/.test(x)) {
      return this.recommend();
    }
    if (/^(i have (a lot|too much|so much) to do|there s too much to do|i m swamped|المهام كتير|مضغوط)$/.test(x)) {
      this.taskSummary();
      return true;
    }
    if (
      /^(what should i (do|work on)( now| first)?|what now|اعمل ايه( دلوقتي)?|ابدا بايه)$/.test(
        x,
      )
    ) {
      return this.recommend();
    }
    if (
      /^(plan my day|brief me|daily brief|summary of my day|رتب يومي|رتبلي يومي|خطط يومي)$/.test(
        x,
      )
    ) {
      return this.briefing();
    }
    if (
      /^(auto ?schedule|schedule my day|fill my day|جدول يومي|جدوله تلقائيه|جدول مهامي)/.test(
        x,
      )
    ) {
      const target = this.parseTargetDate(raw) || this.deps.getSelectedDate() || todayKey();
      this.runAutoSchedule(target);
      return true;
    }
    if (
      /(at risk|will i (make|miss)|can i finish everything|هلحق|هيفوتني)/.test(
        x,
      )
    ) {
      const r = this.atRisk();
      if (r.length) {
        this.listTasks(
          r,
          this.sayText(
            "These tasks don't fit cleanly inside your working hours:",
            "هذه المهام لا تتسع لها ساعات العمل الحالية:",
          ),
        );
      } else {
        this.say(
          "bot",
          this.sayText(
            "Every upcoming task fits in your current schedule.",
            "كل المهام القادمة مغطاة في الجدول الحالي.",
          ),
        );
      }
      return true;
    }

    // Prayer-specific "when is <prayer>?" before task "when is <task>?"
    const prayerAsk = raw.match(
      /^(?:when\s+is|what\s+time\s+is|امتى|إمتى|متى|الساعة\s+كام)\s+(?:صلاة\s+|صلاه\s+)?(fajr|dhuhr|zuhr|asr|maghrib|isha|الفجر|فجر|الظهر|ظهر|العصر|عصر|المغرب|مغرب|العشاء|عشاء|عشا)\s*[?؟]*$/i,
    );
    if (prayerAsk) {
      const key = findPrayerKeyInText(prayerAsk[1]);
      if (key) {
        this.showSpecificPrayer(key);
        return true;
      }
    }

    // Task timing query
    if (
      (m = raw.match(
        /^(?:when (?:is|will i do|am i doing)|امتى|إمتى|متى)\s+(.+?)[?؟]*$/i,
      ))
    ) {
      const t = this.referencedTask(m[1]);
      if (!t) return true;
      const slots = this.buildScheduleBlocks()
        .filter((b) => b.task.id === t.id)
        .map(
          (b) => `• ${this.fmtDate(b.key)} ${toTime(b.from)}–${toTime(b.to)}`,
        );
      this.state.lastTaskId = t.id;
      this.persistState();
      this.say(
        "bot",
        t.title +
          "\n" +
          (slots.join("\n") ||
            this.sayText("Not on the schedule yet.", "غير مجدولة بعد.")),
      );
      return true;
    }

    // Split task
    if (
      (m = raw.match(
        /^(?:split|break|قسم|قسّم)\s+(.+?)\s+(?:into|to|على|إلى|الى)\s+(\d+)/i,
      ))
    ) {
      const t = this.referencedTask(m[1]);
      const n = Number(m[2]);
      if (!t) return true;
      if (t.completed || t.failed || n < 2 || n > 8) {
        this.say(
          "bot",
          this.sayText(
            "I can split an open task into 2 to 8 parts.",
            "أقدر أقسم مهمة مفتوحة إلى 2 حتى 8 أجزاء.",
          ),
        );
        return true;
      }
      const each = Math.ceil((t.durationMin || 60) / n);
      this.askConfirm(
        this.sayText(
          `Split “${t.title}” into ${n} parts of ${fmtMinutes(each)}?`,
          `أقسم «${t.title}» إلى ${n} أجزاء، كل جزء ${fmtMinutes(each, true)}؟`,
        ),
        () => {
          this.snapshot();
          const currentTasks = [...this.deps.getData().tasks];
          const idx = currentTasks.findIndex((v) => v.id === t.id);
          if (idx === -1) return;
          const parts: TaskItem[] = Array.from({ length: n }, (_, i) => ({
            ...t,
            id: `task-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: `${t.title} (${i + 1}/${n})`,
            durationMin: each,
          }));
          currentTasks.splice(idx, 1, ...parts);
          this.deps.replaceTasks(currentTasks);
          this.state.lastTaskId = parts[0].id;
          this.persistState();
          this.say(
            "bot",
            this.sayText(`Split into ${n} tasks.`, `تم التقسيم إلى ${n} مهام.`),
            [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
          );
        },
      );
      return true;
    }

    // Carry over unfinished today tasks to tomorrow
    if (
      /^(carry over|roll over|move unfinished|رحل مهام اليوم|انقل مهام اليوم.*بكره|انقل الغير مكتمل لبكره)/i.test(
        x,
      )
    ) {
      const today = todayKey();
      const pendingToday = this.openTasks().filter((t) => t.dueDate === today);
      if (!pendingToday.length) {
        this.say(
          "bot",
          this.sayText(
            "You have no unfinished tasks scheduled for today.",
            "لا توجد مهام غير مكتملة ليومنا هذا.",
          ),
        );
        return true;
      }
      this.askConfirm(
        this.sayText(
          `Move ${pendingToday.length} unfinished task(s) from today to tomorrow?`,
          `أنقل ${pendingToday.length} مهمة غير مكتملة من اليوم إلى بكرة؟`,
        ),
        () => {
          this.snapshot();
          const tomorrow = addDaysKey(today, 1);
          if (this.deps.carryOverTasksToTomorrow) {
            this.deps.carryOverTasksToTomorrow();
          } else {
            const ids = new Set(pendingToday.map((t) => t.id));
            this.deps.replaceTasks(
              this.deps
                .getData()
                .tasks.map((task) =>
                  ids.has(task.id) ? { ...task, dueDate: tomorrow } : task,
                ),
            );
          }
          this.deps.onSelectDate(tomorrow);
          this.say(
            "bot",
            this.sayText(
              `Moved ${pendingToday.length} task(s) to tomorrow.`,
              `تم نقل ${pendingToday.length} مهمة إلى بكرة.`,
            ),
            [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
          );
        },
      );
      return true;
    }

    // Bulk move overdue
    if (
      /^(move|reschedule|postpone|انقل|اجل) (all |كل )?(the |my )?(overdue|المتاخر|المتاخره)/.test(
        x,
      )
    ) {
      const late = this.openTasks().filter(
        (t) => t.dueDate && t.dueDate < todayKey(),
      );
      if (!late.length) {
        this.say(
          "bot",
          this.sayText("Nothing is overdue.", "لا توجد مهام متأخرة."),
        );
        return true;
      }
      const date = this.parseTargetDate(raw) || todayKey();
      this.askConfirm(
        this.sayText(
          `Move ${late.length} overdue task(s) to ${this.fmtDate(date)}?`,
          `أنقل ${late.length} مهمة متأخرة إلى ${this.fmtDate(date)}؟`,
        ),
        () => {
          this.snapshot();
          const lateIds = new Set(late.map((t) => t.id));
          const updated = this.deps
            .getData()
            .tasks.map((task) =>
              lateIds.has(task.id) ? { ...task, dueDate: date } : task,
            );
          this.deps.replaceTasks(updated);
          this.deps.onSelectDate(date);
          this.say(
            "bot",
            this.sayText(
              `Moved ${late.length} overdue task(s) to ${this.fmtDate(date)}.`,
              `تم نقل ${late.length} مهمة متأخرة إلى ${this.fmtDate(date)}.`,
            ),
            [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
          );
        },
      );
      return true;
    }

    // Bulk clear completed
    if (
      /^(delete|clear|remove|امسح|احذف) (all )?(the |my )?(completed|done|finished|المكتمل|المكتمله|المنتهيه)( tasks)?$/.test(
        x,
      )
    ) {
      const done = this.doneTasks();
      if (!done.length) {
        this.say(
          "bot",
          this.sayText("There are no completed tasks.", "لا توجد مهام مكتملة."),
        );
        return true;
      }
      this.askConfirm(
        this.sayText(
          `Delete ${done.length} completed task(s)?`,
          `أحذف ${done.length} مهمة مكتملة؟`,
        ),
        () => {
          this.snapshot();
          if (this.deps.clearCompletedTasks) {
            this.deps.clearCompletedTasks();
          } else {
            this.deps.replaceTasks(
              this.deps.getData().tasks.filter((t) => !t.completed),
            );
          }
          this.say(
            "bot",
            this.sayText(
              `Cleared ${done.length} completed task(s).`,
              `تم مسح ${done.length} مهمة مكتملة.`,
            ),
            [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
          );
        },
        true,
      );
      return true;
    }

    return false;
  }

  private isTaskMutationText(raw: string): boolean {
    return /^(?:add|new task|schedule|finished|finish|complete|completed|mark|delete|remove|cancel|move|reschedule|postpone|delay|shift|rename|retitle|change|update|make|set|split|reopen|uncheck|unschedule|أضف|اضف|ضيف|سجل|خلصت|انهيت|أنهيت|انجزت|أنجزت|احذف|امسح|شيل|الغي|الغ|انقل|اجل|أجل|عدل|عدّل|غير|غيّر|خلي|اجعل|قسم|قسّم|افتح)(?=\s|$)/i.test(
      raw.trim(),
    );
  }

  private handleCore(text: string): boolean {
    const raw = text.trim();
    const x = clean(raw);
    if (!raw) return true;
    this.state.turn++;

    if (this.handleConfirmation(x)) return true;

    if (/^(undo|undo that|تراجع|الغاء اخر حاجه|الغاء اخر شيء)$/i.test(x)) {
      this.undoLast();
      return true;
    }
    if (
      /^(help|commands|what can you do|مساعده|ساعدني|الاوامر|اوامر)$/i.test(x)
    ) {
      const prayerEn = this.islamicOn()
        ? '\n• “All prayers” / “When is Asr?” / “I prayed Dhuhr”'
        : "";
      const prayerAr = this.islamicOn()
        ? "\n• «مواقيت الصلاة» / «امتى العصر؟» / «صليت الظهر»"
        : "";
      this.say(
        "bot",
        this.sayText(
          `Here is what I can do:\n• “Add study biology 90m tomorrow at 5pm”\n• “Add gym after Maghrib” / “from 3 to 5”\n• “Finished biology” / “Reopen biology”\n• “Move it to Friday at 5pm” / “Shift it later 30m”\n• “Unschedule biology” / “Rename biology to genetics”\n• “Delete biology” (asks first) / “Split biology into 3”\n• “Show overdue tasks” / “Show high priority” / “Show study tasks”\n• “Plan my day” / “Auto-schedule today” / “Carry over tasks”\n• “Show my habits” / “Done habit reading” / “Add habit walk”\n• “Note: buy coffee” / “Show my notes”\n• “My progress” / “Focus time today” / “Start focus”${prayerEn}\n• “Undo”`,
          `إليك ما يمكنني فعله:\n• «أضف مذاكرة أحياء 90 دقيقة بكرة الساعة 5»\n• «أضف جيم من 3 ل 5» أو «بعد المغرب»\n• «خلصت الأحياء» / «افتح الأحياء تاني»\n• «انقلها للجمعة الساعة 5» / «أجلها نص ساعة»\n• «شيل وقت الأحياء» / «غير اسم الأحياء إلى وراثة»\n• «احذف الأحياء» (سأطلب التأكيد) / «قسم الأحياء على 3»\n• «اعرض المتأخر» / «المهام العاجلة» / «مهام المذاكرة»\n• «رتب يومي» / «جدولة تلقائية» / «رحّل مهام اليوم»\n• «عاداتي» / «عملت عادة القراءة» / «أضف عادة المشي»\n• «ملاحظة: اشتري قهوة» / «اعرض ملاحظاتي»\n• «إنجازي» / «وقت التركيز» / «ابدأ التركيز»${prayerAr}\n• «تراجع»`,
        ),
      );
      return true;
    }
    if (
      /^(hi|hello|hey|salam|assalamu alaikum|good morning|good afternoon|good evening|hi how are you|how are you|how r u|whats up|what s up|مرحبا|اهلا|أهلا|السلام عليكم|ازيك|كيف حالك|اخبارك ايه|صباح الخير|مساء الخير)$/i.test(
        x,
      )
    ) {
      this.say(
        "bot",
        this.sayText(
          "Hey! Doing well and ready to help. Ask me to manage your tasks, habits, notes, focus timer, or plan your day.",
          "أهلاً بك! جاهز للمساعدة في مهامك وعاداتك وملاحظاتك وجلسات التركيز وتخطيط يومك.",
        ),
      );
      return true;
    }
    if (/^(who are you|what are you|what s your name|انت مين|من انت|مين انت|اسمك ايه)$/i.test(x)) {
      this.say(
        "bot",
        this.sayText(
          "I'm Nazmli's planner assistant. I can organize your day, add or reschedule tasks, track habits and notes, and help you focus.",
          "أنا مساعد نظملي. أقدر أرتب يومك، وأضيف وأجدول مهامك، وأتابع عاداتك وملاحظاتك، وأساعدك على التركيز.",
        ),
      );
      return true;
    }
    if (/^(thanks|thank you|thank u|thx|thanks a lot|thank you very much|thank you so much|شكرا|شكرا جزيلا|متشكر|تسلم|يعطيك العافيه|جزاك الله خيرا)$/i.test(x)) {
      this.say("bot", this.sayText("You're welcome!", "العفو، بالتوفيق دائماً."));
      return true;
    }

    // Quick notes: add
    const noteMatch =
      raw.match(/^(?:note|quick note|jot down|add note|save note|ملاحظة|ملاحظه|أضف ملاحظة|اضف ملاحظة|اكتب ملاحظة|دون|دوّن)\s*:?\s+(.+)$/iu);
    if (noteMatch && noteMatch[1].trim() && !/^(?:s|my notes|show)$/i.test(noteMatch[1].trim())) {
      return this.handleNoteAdd(noteMatch[1].trim());
    }
    // Quick notes: list
    if (/^(?:show |list |view |open |ac)?(?:my )?(?:quick )?notes$|^(?:اعرض |وريني )?(?:ملاحظاتي|الملاحظات)$/.test(x)) {
      this.handleShowNotes();
      return true;
    }

    // Prayer logging ("I prayed Dhuhr", "prayed Asr", "صليت العصر")
    const prayedMatch = raw.match(
      /^(?:i\s+)?(?:just\s+)?(?:prayed|logged|finished praying|صليت|اديت|أديت)\s+(?:صلاة\s+|صلاه\s+)?(fajr|dhuhr|zuhr|asr|maghrib|isha|الفجر|فجر|الظهر|ظهر|العصر|عصر|المغرب|مغرب|العشاء|عشاء|عشا)(?=\s|$|[.!?؟])/i,
    );
    if (prayedMatch) {
      const key = findPrayerKeyInText(prayedMatch[1]);
      if (key) return this.logPrayer(key);
    }

    // Prayer schedule queries — ONLY when NOT a task mutation like "finished fajr prayer"!
    if (!this.isTaskMutationText(raw)) {
      if (
        /\b(?:all prayers|prayer schedule|prayer times|today s prayers|prayers today)\b|مواقيت الصلاه|مواعيد الصلاه|كل الصلوات|الصلوات اليوم|صلوات اليوم/.test(
          x,
        )
      ) {
        this.showAllPrayers();
        return true;
      }
      if (/\b(?:next prayer|upcoming prayer)\b|الصلاه القادمه|الصلاه الجايه|الاذان القادم/.test(x)) {
        if (!this.islamicOn()) {
          this.say(
            "bot",
            this.sayText(
              "Islamic mode is turned off in Preferences, so prayer times are hidden.",
              "الوضع الإسلامي متوقف في الإعدادات، لذلك مواقيت الصلاة مخفية.",
            ),
          );
          return true;
        }
        const p = this.deps.getPrayers();
        this.say(
          "bot",
          this.sayText(
            `Next prayer is ${p.nextPrayer.label} at ${p.nextPrayer.time} (in ${formatCountdown(p.nextPrayer.minutesUntil)}).`,
            `الصلاة القادمة هي ${p.nextPrayer.labelAr} الساعة ${p.nextPrayer.time} (بعد ${formatCountdown(p.nextPrayer.minutesUntil, true)}).`,
          ),
          [
            {
              label: this.sayText("All prayers", "كل المواقيت"),
              command: this.sayText("all prayers", "مواقيت الصلاة"),
            },
          ],
        );
        return true;
      }
      if (/^(?:fajr|dhuhr|zuhr|asr|maghrib|isha|الفجر|الظهر|العصر|المغرب|العشاء)$/.test(x)) {
        const key = findPrayerKeyInText(x);
        if (key) {
          this.showSpecificPrayer(key);
          return true;
        }
      }
    }

    // Progress / stats / streak / focus time
    if (
      /\b(?:my progress|my stats|progress|stats|how did i do|focus time|focus stats|my streak|my level|how much xp|my xp)\b|انجازي|تقدمي|احصائياتي|مستوايا|وقت التركيز|ركزت قد ايه|سلسلتي|نقاطي/.test(
        x,
      )
    ) {
      this.showProgress();
      return true;
    }

    // Habits: list / complete / add
    if (
      /^(?:show |list |my |all |open |check )?(?:habits|daily habits)$|^(?:اعرض |وريني )?(?:عاداتي|العادات|كم عاده|كام عاده)/.test(
        x,
      )
    ) {
      this.showHabits();
      return true;
    }
    const habitDoneMatch = raw.match(
      /^(?:done(?:\s+with)?\s+habit|completed?\s+habit|check(?:ed)?\s+(?:off\s+)?habit|log\s+habit|i\s+did\s+(?:my\s+)?habit|خلصت\s+عادة|عملت\s+عادة|سجل\s+عادة|تمت\s+عادة)\s+(.+)$/iu,
    );
    if (habitDoneMatch && habitDoneMatch[1].trim()) {
      return this.completeHabit(habitDoneMatch[1].trim());
    }
    if (
      /(add|create|new).*(habit)|(?:أضف|اضف|ضيف|انشئ|إنشاء).*عادة/i.test(raw) &&
      this.addHabitFromText(raw)
    ) {
      return true;
    }

    // Free / open hours query
    if (
      /(free time|open time|open hours|available time|available hours|how much free|وقت متاح|وقت فاضي|ساعات متاحه)/i.test(
        x,
      )
    ) {
      const d = this.deps.getData();
      const targetDate =
        this.parseTargetDate(raw) || this.deps.getSelectedDate() || todayKey();
      const s = parseHHMM(d.workingHours.start) ?? 9 * 60;
      const e = parseHHMM(d.workingHours.end) ?? 18 * 60;
      const intervals = this.scheduleBlocksForDay(targetDate)
        .map((block) => ({
          from: Math.max(s, block.from),
          to: Math.min(e, block.to),
        }))
        .filter((block) => block.to > block.from)
        .sort((a, b) => a.from - b.from);
      let occupiedMin = 0;
      let occupiedFrom = -1;
      let occupiedTo = -1;
      for (const interval of intervals) {
        if (occupiedFrom < 0) {
          occupiedFrom = interval.from;
          occupiedTo = interval.to;
        } else if (interval.from <= occupiedTo) {
          occupiedTo = Math.max(occupiedTo, interval.to);
        } else {
          occupiedMin += occupiedTo - occupiedFrom;
          occupiedFrom = interval.from;
          occupiedTo = interval.to;
        }
      }
      if (occupiedFrom >= 0) occupiedMin += occupiedTo - occupiedFrom;
      const freeMin = Math.max(0, e - s - occupiedMin);
      this.say(
        "bot",
        this.sayText(
          `You have about ${fmtMinutes(freeMin)} open on ${this.fmtDate(targetDate)} within ${d.workingHours.start}–${d.workingHours.end}.`,
          `لديك حوالي ${fmtMinutes(freeMin, true)} متاحة يوم ${this.fmtDate(targetDate)} بين ${d.workingHours.start}–${d.workingHours.end}.`,
        ),
      );
      return true;
    }

    // Filtered task queries: overdue, priority, category, tomorrow, completed today
    if (
      /^(?:show |list |what are |my )?(?:overdue|late)(?: tasks)?$|^(?:اعرض |وريني )?(?:المهام )?(?:المتاخره|المتاخر)$/.test(
        x,
      )
    ) {
      const late = this.openTasks().filter(
        (t) => t.dueDate && t.dueDate < todayKey(),
      );
      this.listTasks(
        late,
        this.sayText("Overdue tasks:", "المهام المتأخرة:"),
        late.length
          ? [
              {
                label: this.sayText("Move all to today", "انقل الكل لليوم"),
                command: this.sayText(
                  "move all overdue to today",
                  "انقل كل المتأخر لليوم",
                ),
                kind: "primary",
              },
            ]
          : undefined,
      );
      return true;
    }
    const prioQuery = x.match(
      /^(?:show |list |my |view )?(high|urgent|medium|low)(?: priority)?(?: tasks)?$|^(?:اعرض |وريني )?(?:المهام )?(العاجله|عاليه الاولويه|المتوسطه|المنخفضه)$/,
    );
    if (prioQuery) {
      const word = prioQuery[1] || prioQuery[2];
      const level: TaskPriority =
        /^(high|urgent|العاجله|عاليه الاولويه)$/.test(word)
          ? "high"
          : /^(low|المنخفضه)$/.test(word)
            ? "low"
            : "medium";
      const list = this.openTasks().filter((t) => t.priority === level);
      this.listTasks(
        list,
        this.sayText(
          `${level[0].toUpperCase() + level.slice(1)}-priority open tasks:`,
          level === "high"
            ? "المهام عالية الأولوية:"
            : level === "low"
              ? "المهام منخفضة الأولوية:"
              : "المهام متوسطة الأولوية:",
        ),
      );
      return true;
    }
    const catQuery = x.match(
      /^(?:show |list |my |view )?(study|work|personal|spiritual)(?: tasks)?$|^(?:اعرض |وريني )?(?:مهام )?(المذاكره|الدراسه|الشغل|العمل|الشخصيه|الدينيه|العباده)$/,
    );
    if (catQuery) {
      const word = catQuery[1] || catQuery[2];
      const cat: TaskCategory =
        /^(study|المذاكره|الدراسه)$/.test(word)
          ? "study"
          : /^(personal|الشخصيه)$/.test(word)
            ? "personal"
            : /^(spiritual|الدينيه|العباده)$/.test(word)
              ? "spiritual"
              : "work";
      const list = this.openTasks().filter((t) => t.category === cat);
      this.listTasks(
        list,
        this.sayText(
          `${cat[0].toUpperCase() + cat.slice(1)} open tasks:`,
          `مهام ${cat === "study" ? "المذاكرة" : cat === "personal" ? "شخصية" : cat === "spiritual" ? "دينية" : "العمل"}:`,
        ),
      );
      return true;
    }
    if (/^(?:what s |what is )?(?:done|completed) today$|^(?:اللي خلصته النهارده|المكتمل اليوم)$/.test(x)) {
      const today = todayKey();
      const doneToday = this.doneTasks().filter(
        (t) => t.completedAt && t.completedAt.slice(0, 10) === today,
      );
      this.listTasks(
        doneToday,
        this.sayText("Completed today:", "المكتمل اليوم:"),
      );
      return true;
    }

    // Specific prayer counts before generic "how many"
    if (/\bhow many prayers\b|صليت كام|كم صلاه/.test(x)) {
      const logged = new Set(this.deps.getData().prayedByDate?.[todayKey()] || []).size;
      this.say(
        "bot",
        this.sayText(
          `You've logged ${logged}/5 prayers today.`,
          `سجلت ${logged}/5 صلوات اليوم.`,
        ),
      );
      return true;
    }
    if (/\bhow many habits\b|كم عاده|كام عاده/.test(x)) {
      this.showHabits();
      return true;
    }

    // Summaries & schedule checks
    if (
      /(how many|workload|how much.*(left|work)|remaining tasks|task summary|ملخص|فاضل|متبقي|عدد المهام|قد ايه.*(شغل|مهام)|كام مهمه)/i.test(
        raw,
      )
    ) {
      this.taskSummary();
      return true;
    }
    if (
      /(what.*(next|should i do)|next task|up next|مهمتي القادمه|المهمه القادمه|اعمل ايه دلوقتي|ابدا بايه)/i.test(
        x,
      )
    ) {
      this.nextTask();
      return true;
    }
    if (
      /(check.*(schedule|plan)|review.*(schedule|plan)|overload|behind|too much|مشاكل.*(جدول|مهام)|راجع.*(جدول|خطه)|مضغوط|متأخر|الجدول.*(تمام|كويس))/i.test(
        raw,
      )
    ) {
      this.insights();
      return true;
    }
    if (
      /(show|list|view|display|اعرض|وريني|اظهر|قائمة).*(tasks|مهام)/i.test(raw)
    ) {
      const finished = /(done|finished|completed|منتهيه|منجزة|مكتملة)/i.test(
        raw,
      );
      const list = finished ? this.doneTasks() : this.openTasks();
      this.listTasks(
        list,
        this.sayText(
          finished ? "Completed tasks:" : "Open tasks:",
          finished ? "المهام المكتملة:" : "المهام المفتوحة:",
        ),
        finished && list.length
          ? [
              {
                label: this.sayText("Clear completed", "مسح المكتمل"),
                command: this.sayText("clear completed tasks", "امسح المهام المكتملة"),
                kind: "danger",
              },
            ]
          : undefined,
      );
      return true;
    }
    if (
      /(what.*(due|deadline)|due today|due tomorrow|المطلوب.*اليوم|مواعيد.*اليوم|ايه.*عليا.*اليوم|مهام بكره|مهام بكرة)/i.test(
        raw,
      )
    ) {
      const targetDate = this.parseTargetDate(raw);
      const due = this.openTasks().filter((t) =>
        targetDate
          ? t.dueDate === targetDate
          : t.dueDate && t.dueDate <= todayKey(),
      );
      this.listTasks(
        due,
        targetDate
          ? this.sayText(
              `Due on ${this.fmtDate(targetDate)}:`,
              `المهام المستحقة في ${this.fmtDate(targetDate)}:`,
            )
          : this.sayText(
              "Due today or overdue:",
              "المهام المستحقة اليوم أو المتأخرة:",
            ),
      );
      return true;
    }
    if (
      /(today|tomorrow|tonight|بكره|بكرة|غدا|اليوم).*(plan|schedule|agenda|جدول|خطة)|(?:plan|schedule|agenda|جدول|خطة).*(today|tomorrow|tonight|بكره|بكرة|غدا|اليوم)/i.test(
        raw,
      )
    ) {
      const key = this.parseTargetDate(raw) || todayKey();
      this.showDay(key);
      return true;
    }
    if (/(^|\b)(undo|تراجع)(\b|$)/i.test(raw)) {
      this.undoLast();
      return true;
    }

    // Add task
    if (/^(add|new task|أضف|اضف|ضيف|سجل)(?=\s|$)/i.test(raw)) {
      this.botAddTask(raw);
      return true;
    }

    // Unschedule / clear time
    if (/^(?:unschedule|clear time(?: for)?|remove time(?: from)?|شيل وقت|امسح وقت|احذف وقت|الغي وقت)\s+/i.test(raw)) {
      const t = this.referencedTask(raw);
      if (!t) return true;
      this.snapshot();
      this.deps.updateTask(t.id, { startTime: undefined });
      this.state.lastTaskId = t.id;
      this.persistState();
      this.say(
        "bot",
        this.sayText(
          `Removed the scheduled time from “${t.title}”. It's now flexible.`,
          `تمت إزالة الوقت المحدد من «${t.title}». أصبحت مهمة مرنة.`,
        ),
        [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
      );
      return true;
    }

    // Reopen / mark not done
    if (/^(?:reopen|uncheck|uncomplete|mark .* not done|افتح|ارجع .* مفتوح)/i.test(raw)) {
      const t = this.referencedTask(raw);
      if (!t) return true;
      if (!t.completed) {
        this.say(
          "bot",
          this.sayText(
            `“${t.title}” is already open.`,
            `«${t.title}» مفتوحة بالفعل.`,
          ),
        );
        return true;
      }
      this.snapshot();
      this.deps.toggleTask(t.id);
      this.say(
        "bot",
        this.sayText(`Reopened “${t.title}”.`, `تمت إعادة فتح «${t.title}».`),
        [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
      );
      return true;
    }

    // Complete task
    if (
      /(i finished|finished|complete|completed|mark.*done|خلصت|انتهيت|أنهيت|انجزت|أنجزت|تمت|خلصنا)/i.test(
        raw,
      )
    ) {
      const t = this.referencedTask(raw);
      if (!t) return true;
      if (t.completed) {
        this.say(
          "bot",
          this.sayText(
            `“${t.title}” is already completed.`,
            `«${t.title}» مكتملة بالفعل.`,
          ),
        );
        return true;
      }
      this.snapshot();
      this.deps.toggleTask(t.id);
      this.say(
        "bot",
        this.sayText(
          `Marked “${t.title}” as done. Nice work!`,
          `تم إتمام «${t.title}». أحسنت!`,
        ),
        [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
      );
      return true;
    }

    // Delete task
    if (/^(delete|remove|cancel|احذف|امسح|الغ|الغي|شيل)/i.test(raw)) {
      const t = this.referencedTask(raw);
      if (!t) return true;
      this.askConfirm(
        this.sayText(`Delete “${t.title}”?`, `هل أحذف «${t.title}»؟`),
        () => {
          this.snapshot();
          this.deps.deleteTask(t.id);
          this.state.lastTaskId = null;
          this.persistState();
          this.say(
            "bot",
            this.sayText(`Deleted “${t.title}”.`, `تم حذف «${t.title}».`),
            [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
          );
        },
        true,
      );
      return true;
    }

    // Contextual rename
    const contextualRename = raw.match(
      /^(?:call|name)\s+(?:it|that|this)\s+(.+)$|^(?:سميها|سمّيها|سميه)\s+(.+)$/i,
    );
    if (contextualRename && this.state.lastTaskId) {
      const task = this.findId(this.state.lastTaskId);
      const newTitle = (contextualRename[1] || contextualRename[2] || "")
        .trim()
        .replace(/[.!?؟]+$/, "");
      if (task && newTitle) {
        const oldTitle = task.title;
        this.snapshot();
        this.deps.updateTask(task.id, {
          title: newTitle,
          category: detectCategory(newTitle),
        });
        this.state.lastTaskId = task.id;
        this.persistState();
        this.say(
          "bot",
          this.sayText(
            `Renamed “${oldTitle}” to “${newTitle}”.`,
            `تم تغيير اسم «${oldTitle}» إلى «${newTitle}».`,
          ),
          [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
        );
        return true;
      }
    }

    // Explicit rename
    const rename =
      raw.match(/^(?:rename|retitle)\s+(.+?)\s+(?:to|as)\s+(.+)$/i) ||
      raw.match(/^change\s+(?:the\s+)?name\s+of\s+(.+?)\s+to\s+(.+)$/i) ||
      raw.match(/^(?:غير|غيّر)\s+اسم\s+(.+?)\s+(?:إلى|الى|لـ)\s+(.+)$/iu);
    if (rename) {
      const task = this.referencedTask(rename[1]);
      const newTitle = rename[2].trim().replace(/[.!?؟]+$/, "");
      if (!task) return true;
      if (!newTitle) {
        this.say(
          "bot",
          this.sayText(
            `What should I rename “${task.title}” to?`,
            `ما الاسم الجديد لمهمة «${task.title}»؟`,
          ),
        );
        return true;
      }
      const oldTitle = task.title;
      this.snapshot();
      this.deps.updateTask(task.id, {
        title: newTitle,
        category: detectCategory(newTitle),
      });
      this.state.lastTaskId = task.id;
      this.persistState();
      this.say(
        "bot",
        this.sayText(
          `Renamed “${oldTitle}” to “${newTitle}”.`,
          `تم تغيير اسم «${oldTitle}» إلى «${newTitle}».`,
        ),
        [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
      );
      return true;
    }

    // Shift earlier/later
    if (
      /^(?:shift|push|delay|pull)\b.*\b(?:earlier|later|by\s+\d+)\b|^(?:أجل|اجل|قدم)(?=\s).*\d*\s*(?:د|س|دقيقة|دقيقه|ساعة|ساعه|نص)/i.test(
        raw,
      )
    ) {
      return this.shiftTaskTime(raw);
    }

    // Move
    if (/^(move|reschedule|postpone|delay|انقل|اجل|أجل|أخر|اخر)/i.test(raw)) {
      return this.moveTask(raw);
    }

    // Change / update / make / set
    if (
      /^(change|update|make|set|increase|reduce|lower|خلي|اجعل|عدل|عدّل|غير|غيّر)/i.test(
        raw,
      )
    ) {
      if (
        /(^| )(it|that|this|دي|ده)( |$)/.test(x) ||
        this.matchTasks(raw).length
      ) {
        return this.changeTask(raw);
      }
    }

    // Start focus
    if (
      /^(start|begin|ابدأ|ابدا|شغل)(?=\s).*(pomodoro|timer|focus|تركيز|مؤقت|بومودورو)|^(start|begin|ابدأ|ابدا|شغل)\s+(focus|timer|pomodoro|جلسة تركيز)/i.test(
        raw,
      )
    ) {
      this.deps.startFocusSession();
      this.deps.goToFocusView();
      this.say(
        "bot",
        this.sayText("Focus session started.", "بدأت جلسة التركيز."),
      );
      return true;
    }

    // Pause focus
    if (
      /^(pause|stop|وقف|اوقف|أوقف)(?=\s).*(timer|pomodoro|focus|مؤقت|بومودورو|تركيز)/i.test(
        raw,
      )
    ) {
      this.deps.pauseFocusSession();
      this.say("bot", this.sayText("Timer paused.", "تم إيقاف المؤقت مؤقتاً."));
      return true;
    }

    // Pronoun quick priority
    if (
      /^(it|that|this|دي|ده|المهمه|المهمة)(?=\s|$)/i.test(raw) &&
      this.state.lastTaskId
    ) {
      const t = this.findId(this.state.lastTaskId);
      if (t && /(high|urgent|important|عاجل|مهم|عالي)/i.test(raw)) {
        this.snapshot();
        this.deps.updateTask(t.id, { priority: "high" });
        this.say(
          "bot",
          this.sayText(
            `Set “${t.title}” to high priority.`,
            `تم جعل «${t.title}» عالية الأولوية.`,
          ),
          [{ label: this.sayText("Undo", "تراجع"), action: "undo" }],
        );
        return true;
      }
    }

    if (/^(add|new task|schedule|أضف|اضف|ضيف|سجل)(?=\s|$)/i.test(raw)) {
      this.botAddTask(raw);
      return true;
    }

    if (
      /\b(i am|im|i m|i'm) (tired|exhausted|overwhelmed|stressed|burnt out|burned out|bored)\b|تعبان|مرهق|مضغوط/i.test(
        raw,
      )
    ) {
      this.respondToUnknown(raw);
      return true;
    }

    if (
      /[?؟]/.test(raw) ||
      /^(what|when|where|why|how|who|can you|could you|do you|is there|هل|متى|فين|ليه|لماذا|كيف|ما|ماذا|هو|هي)/i.test(
        raw,
      )
    ) {
      this.say(
        "bot",
        this.islamicOn()
          ? this.sayText(
              "I can help with your Nazmli tasks, habits, notes, Focus sessions, and prayer times. Try “What's my next task?” or “Plan my day”.",
              "أستطيع مساعدتك في مهامك وعاداتك وملاحظاتك وجلسات التركيز ومواقيت الصلاة. جرّب «ما مهمتي القادمة؟» أو «رتب يومي».",
            )
          : this.sayText(
              "I can help with your Nazmli tasks, habits, notes, Focus sessions, and progress. Try “What's my next task?” or “Plan my day”.",
              "أستطيع مساعدتك في مهامك وعاداتك وملاحظاتك وجلسات التركيز وإنجازك. جرّب «ما مهمتي القادمة؟» أو «رتب يومي».",
            ),
      );
      return true;
    }
    return false;
  }

  private fixTypo(raw: string): string {
    const first = raw.split(/\s+/)[0];
    const f = first.toLowerCase();
    const verb =
      f.length >= 5 &&
      [
        "finished",
        "complete",
        "delete",
        "remove",
        "postpone",
        "reschedule",
        "change",
        "rename",
        "schedule",
        "unschedule",
      ].find((v) => v !== f && editDistance(f, v) === 1);
    return verb && this.matchTasks(raw.slice(first.length)).length
      ? verb + raw.slice(first.length)
      : raw;
  }

  private understand(input: string): string {
    let t = input.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
    if (/^(add|new task|أضف|اضف|note:|ملاحظة:|ملاحظه:)\s/i.test(t)) return t;
    let before = "";
    do {
      before = t;
      t = t
        // English fillers
        .replace(
          /^(?:hey|hi|hello|ok|okay|so|um|uh|also|actually|please|pls|plz|nazmli)[, ]+/i,
          "",
        )
        .replace(/^(?:can|could|would|will) (?:you|u) (?:please )?/i, "")
        .replace(
          new RegExp(
            `^(?:i(?:'d| would) like(?: you)? to|i (?:want|need)(?: you)? to|i wanna|let's|go ahead and) (?=(?:${MANAGE})\\b)`,
            "i",
          ),
          "",
        )
        .replace(
          /[, ]+(?:please|pls|plz|for me|thanks|thank you|right now|thx)$/i,
          "",
        )
        // Arabic fillers
        .replace(
          /^(?:يا\s*نظملي|نظملي|لو\s+سمحت|من\s+فضلك|بعد\s+إذنك|بعد\s+اذنك|ممكن|تقدر|طيب|يلا|معلش|بالله)[,، ]+/iu,
          "",
        )
        .replace(
          /[,، ]+(?:لو\s+سمحت|من\s+فضلك|شكرا|شكراً|متشكر|دلوقتي|الآن|الان)$/iu,
          "",
        )
        .replace(/[.!]+$/, "")
        .trim();
    } while (t && t !== before);
    for (const [from, to] of PHRASES) {
      const re = new RegExp(from.source, "iu");
      if (re.test(t)) return t.replace(re, to).replace(/\s+/g, " ").trim();
    }
    return t || input.trim();
  }

  private handle(text: string): boolean {
    let raw = this.understand(text);
    if (!raw) return true;

    const choice = this.state.choice;
    if (choice) {
      const a = clean(raw);
      if (/^(cancel|never mind|nevermind|forget it|stop|الغاء|بلاش|خلاص|لا)$/i.test(a)) {
        this.state.choice = null;
        this.say(
          "bot",
          this.sayText("Okay, cancelled the selection.", "حسناً، ألغيت الاختيار."),
        );
        return true;
      }
      const pool = choice.ids
        .map((id) => this.findId(id))
        .filter((t): t is TaskItem => Boolean(t));
      const idx = [
        /^(1|first|the first( one)?|الاولي|الاول)$/,
        /^(2|second|the second( one)?|التانيه|التاني|الثانيه|الثاني)$/,
        /^(3|third|the third( one)?|التالته|التالت|الثالثه|الثالث)$/,
        /^(4|fourth|الرابعه|الرابع)$/,
        /^(5|fifth|الخامسه|الخامس)$/,
      ].findIndex((r) => r.test(a));
      const named = this.matchTasks(raw, pool);
      const chosen =
        idx >= 0
          ? pool[idx]
          : a.split(" ").length <= 4 && named.length === 1
            ? named[0]
            : null;
      if (chosen) {
        this.state.choice = null;
        this.state.forced = chosen;
        this.state.lastTaskId = chosen.id;
        this.persistState();
        try {
          return this.handle(choice.line);
        } finally {
          this.state.forced = null;
        }
      }
      this.say(
        "bot",
        this.sayText(
          "Pick one of the listed tasks above, or tap Cancel.",
          "اختر إحدى المهام المعروضة أعلاه، أو اضغط إلغاء.",
        ),
        [
          ...pool.map((t, i) => ({
            label: `${i + 1}) ${t.title.slice(0, 22)}`,
            command: String(i + 1),
            kind: "secondary" as const,
          })),
          {
            label: this.sayText("Cancel", "إلغاء"),
            command: this.sayText("cancel", "إلغاء"),
          },
        ],
      );
      return true;
    }

    const parts = /^(add|new task|note|أضف|اضف|ضيف|سجل|ملاحظة|ملاحظه)(?=\s|:|$)/i.test(raw)
      ? [raw]
      : raw.split(JOIN);
    if (parts.length > 1) {
      for (const p of parts) {
        if (!this.handle(p)) this.respondToUnknown(p);
        if (this.state.choice || this.state.pending) break;
      }
      return true;
    }

    if (
      !this.state.pending &&
      /^(yes|no|yeah|nope|نعم|لا)$/i.test(clean(raw))
    ) {
      this.say(
        "bot",
        this.sayText(
          "There's nothing waiting for confirmation.",
          "لا يوجد شيء ينتظر التأكيد.",
        ),
      );
      return true;
    }

    raw = this.fixTypo(raw);
    this.state.line = raw;
    if (/^(add|new task) /i.test(raw) && !/habit/i.test(raw) && !/^add note\b/i.test(raw)) {
      this.state.pending = null;
      this.botAddTask(raw);
      return true;
    }
    if (!this.state.pending && this.smart(raw)) return true;
    return this.handleCore(raw);
  }

  /**
   * Pure, zero-side-effect check returning true only when a request is an
   * obvious, unmistakable local command or query that the offline engine
   * executes accurately without needing an AI round-trip.
   */
  public isObviousRequest(rawInput: string): boolean {
    const trimmed = rawInput.trim();
    if (!trimmed) return true;

    const lines = trimmed
      .split(/[\n;؛]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!lines.length) return true;
    if (lines.length > 3) return false;
    if (lines.length > 1) {
      return lines.every((line) => this.isSingleObviousLine(line));
    }
    return this.isSingleObviousLine(lines[0]);
  }

  private isSingleObviousLine(rawLine: string): boolean {
    const raw = this.understand(rawLine);
    if (!raw) return true;
    const x = clean(raw);

    // Active choice or confirmation dialogs are always local replies when matching
    if (this.state.choice) {
      if (
        /^(cancel|never mind|nevermind|forget it|stop|الغاء|بلاش|خلاص|لا)$/i.test(x) ||
        /^(1|first|the first( one)?|الاولي|الاول|2|second|the second( one)?|التانيه|التاني|الثانيه|الثاني|3|third|the third( one)?|التالته|التالت|الثالثه|الثالث|4|fourth|الرابعه|الرابع|5|fifth|الخامسه|الخامس)$/.test(
          x,
        )
      ) {
        return true;
      }
      const pool = this.state.choice.ids
        .map((id) => this.findId(id))
        .filter((t): t is TaskItem => Boolean(t));
      return x.split(" ").length <= 4 && this.matchTasks(raw, pool).length === 1;
    }

    if (this.state.pending) {
      return (
        /^(yes|yeah|yep|yup|sure|ok|okay|confirm|do it|نعم|ايوه|اه|تمام|اكد|موافق|نفذ)$/i.test(
          x,
        ) ||
        /^(no|nope|cancel|forget that|never mind|nevermind|stop|لا|الغاء|خلاص|بلاش|مش عايز)$/i.test(
          x,
        )
      );
    }

    // Bare confirmation tokens without pending state
    if (/^(yes|no|yeah|nope|نعم|لا)$/i.test(x)) return true;

    // Follow-ups on a recent suggestion
    if (
      this.state.suggested &&
      (/^(something else|another( one)?|not that( one)?|skip( it)?|no the other one|the other one|حاجه تانيه|غيرها|مش دي|اقتراح تاني)$/.test(
        x,
      ) ||
        /^(why|why that( one)?|why did you (choose|pick) that( one)?|why this( one)?|ليه|اشمعنا|اشمعني)$/.test(
          x,
        ))
    ) {
      return true;
    }

    // Exact utility, greeting, help, undo
    if (
      /^(undo|undo that|تراجع|الغاء اخر حاجه|الغاء اخر شيء)$/i.test(x) ||
      /^(help|commands|what can you do|مساعده|ساعدني|الاوامر|اوامر)$/i.test(x) ||
      /^(hi|hello|hey|salam|assalamu alaikum|مرحبا|اهلا|السلام عليكم|ازيك|صباح الخير|مساء الخير)$/i.test(
        x,
      ) ||
      /^(thanks|thank you|thx|شكرا|متشكر|تسلم|يعطيك العافيه)$/i.test(x)
    ) {
      return true;
    }

    // Quick notes (explicit prefix or list)
    const noteMatch = raw.match(
      /^(?:note|quick note|jot down|add note|save note|ملاحظة|ملاحظه|أضف ملاحظة|اضف ملاحظة|اكتب ملاحظة|دون|دوّن)\s*:?\s+(.+)$/iu,
    );
    if (
      noteMatch &&
      noteMatch[1].trim() &&
      !/^(?:s|my notes|show)$/i.test(noteMatch[1].trim())
    ) {
      return true;
    }
    if (
      /^(?:(?:show |list |view |open )?(?:all )?(?:of )?(?:my )?(?:quick )?notes)$|^(?:اعرض |وريني )?(?:ملاحظاتي|الملاحظات)$/.test(
        x,
      )
    ) {
      return true;
    }

    // Focus timer exact commands
    if (
      /^(start|begin|ابدأ|ابدا|شغل)\s+(?:the\s+|a\s+)?(?:pomodoro|timer|focus|focus session|تركيز|مؤقت|بومودورو|جلسة تركيز)(?:\s+session)?$/i.test(
        raw,
      ) ||
      /^(pause|stop|وقف|اوقف|أوقف)\s+(?:the\s+)?(?:timer|pomodoro|focus|مؤقت|بومودورو|تركيز)$/i.test(
        raw,
      )
    ) {
      return true;
    }

    // Prayers: log, all prayers, next prayer, specific prayer time
    if (
      /^(?:i\s+)?(?:just\s+)?(?:prayed|logged|finished praying|صليت|اديت|أديت)\s+(?:صلاة\s+|صلاه\s+)?(fajr|dhuhr|zuhr|asr|maghrib|isha|الفجر|فجر|الظهر|ظهر|العصر|عصر|المغرب|مغرب|العشاء|عشاء|عشا)(?=\s|$|[.!?؟])/i.test(
        raw,
      )
    ) {
      return true;
    }
    if (!this.isTaskMutationText(raw)) {
      if (
        /^(?:what are |show(?: me)? )?(?:all prayers|prayer schedule|prayer times|today s prayers|prayers today)$|^(?:اعرض |ما هي )?(?:مواقيت الصلاه|مواعيد الصلاه|كل الصلوات|الصلوات اليوم|صلوات اليوم)$/.test(
          x,
        ) ||
        /^(?:what is |whats |when is )?(?:the )?(?:next prayer|upcoming prayer)$|^(?:ما هي )?(?:الصلاه القادمه|الصلاه الجايه|الاذان القادم)$/.test(
          x,
        ) ||
        /^(?:when\s+is|what\s+time\s+is|امتى|إمتى|متى|الساعة\s+كام)\s+(?:صلاة\s+|صلاه\s+)?(fajr|dhuhr|zuhr|asr|maghrib|isha|الفجر|فجر|الظهر|ظهر|العصر|عصر|المغرب|مغرب|العشاء|عشاء|عشا)\s*[?؟]*$/i.test(
          raw,
        ) ||
        /^(?:fajr|dhuhr|zuhr|asr|maghrib|isha|الفجر|الظهر|العصر|المغرب|العشاء)$/.test(x) ||
        /\bhow many prayers\b|صليت كام|كم صلاه/.test(x)
      ) {
        return true;
      }
    }

    // Habits: list, unambiguous done habit, explicit add habit
    if (
      /^(?:(?:show |list |all |open |check )?(?:my )?(?:daily )?habits)$|^(?:اعرض |وريني )?(?:عاداتي|العادات|كم عاده|كام عاده)/.test(
        x,
      ) ||
      /\bhow many habits\b/.test(x)
    ) {
      return true;
    }
    const habitDoneMatch = raw.match(
      /^(?:done(?:\s+with)?\s+habit|completed?\s+habit|check(?:ed)?\s+(?:off\s+)?habit|log\s+habit|i\s+did\s+(?:my\s+)?habit|خلصت\s+عادة|عملت\s+عادة|سجل\s+عادة|تمت\s+عادة)\s+(.+)$/iu,
    );
    if (habitDoneMatch?.[1]?.trim() && this.matchHabit(habitDoneMatch[1].trim()).length > 0) {
      return true;
    }
    const habitAddMatch =
      raw.match(
        /^(?:add|create|new|أضف|اضف|ضيف|انشئ|إنشاء)\s+(?:a\s+)?(?:new\s+)?(?:habit|عادة|عاده)\s*:?[\s-]*(.+)$/iu,
      ) || raw.match(/^(?:عادة|عاده|habit)\s*:?\s+(.+)$/iu);
    if (habitAddMatch?.[1]?.trim()) {
      return true;
    }

    // Planning, queries, progress, workload, filtered task lists
    if (
      /^(?:plan my day|brief me|daily brief|summary of my day|رتب يومي|رتبلي يومي|خطط يومي)$/.test(
        x,
      ) ||
      /^(?:auto ?schedule|schedule my day|fill my day|جدول يومي|جدوله تلقائيه|جدول مهامي)(?:\s+(?:today|tomorrow|\d{4}-\d{2}-\d{2}|اليوم|بكره))?$/.test(
        x,
      ) ||
      /^(?:what s |what is |show me |show )?(?:next|my next task|up next)$|^(?:what should i (?:do|work on)(?: now| first)?|what now|اعمل ايه(?: دلوقتي)?|ابدا بايه|ما مهمتي القادمه|مهمتي القادمه|المهمه القادمه)$/.test(
        x,
      ) ||
      /^((?:what s|what is|show(?: me)?) )?(?:due |my )?this week$|^(?:المطلوب |ايه )?الاسبوع ده$/.test(
        x,
      ) ||
      /^(?:(?:show |list |what are |view )?(?:all )?(?:of )?(?:my )?(?:open )?tasks)$|^(?:اعرض |وريني )?(?:كل )?(?:مهامي|المهام|المهام المفتوحه)$/.test(
        x,
      ) ||
      /^(?:(?:show |list |view )?(?:all )?(?:of )?(?:my )?(?:completed|done|finished) tasks)$|^(?:اعرض |وريني )?(?:المهام )?(?:المكتمله|المنجزه|المنتهيه)$/.test(
        x,
      ) ||
      /^(?:(?:show |list |what are |view )?(?:all )?(?:of )?(?:my )?(?:overdue|late)(?: tasks)?)$|^(?:اعرض |وريني )?(?:المهام )?(?:المتاخره|المتاخر)$/.test(
        x,
      ) ||
      /^(?:(?:show |list |view )?(?:all )?(?:of )?(?:my )?(?:high|urgent|medium|low)(?: priority)?(?: tasks)?)$|^(?:اعرض |وريني )?(?:المهام )?(?:العاجله|عاليه الاولويه|المتوسطه|المنخفضه)$/.test(
        x,
      ) ||
      /^(?:(?:show |list |view )?(?:all )?(?:of )?(?:my )?(?:study|work|personal|spiritual)(?: tasks)?)$|^(?:اعرض |وريني )?(?:مهام )?(?:المذاكره|الدراسه|الشغل|العمل|الشخصيه|الدينيه|العباده)$/.test(
        x,
      ) ||
      /^(?:what s |what is )?(?:done|completed) today$|^(?:اللي خلصته النهارده|المكتمل اليوم)$/.test(
        x,
      ) ||
      /^(?:my |show )?(?:progress|stats|focus time(?: today)?|focus stats|my streak|my level|my xp)$|^(?:انجازي|تقدمي|احصائياتي|مستوايا|وقت التركيز|نقاطي)$/.test(
        x,
      ) ||
      /^(?:workload|task summary|free time|open hours|available time|check my schedule|review my schedule|at risk|ملخص المهام|الوقت المتاح|راجع الجدول)$/.test(
        x,
      ) ||
      /^(?:what s due |what is due |due )?(?:today|tomorrow)$|^(?:today|tomorrow) schedule$|^(?:جدول اليوم|جدول بكره|مهام اليوم|مهام بكره)$/.test(
        x,
      ) ||
      /^(?:i (?:only )?(?:have|got)|only have|عندي|معايا|فاضي) \d+ ?(?:min|mins|minute|minutes|hour|hours|دقيقه|دقايق|ساعه|ساعات)$/.test(
        x,
      ) ||
      /^(?:carry over|roll over)(?: tasks)?$|^رحل مهام اليوم$/.test(x) ||
      /^(?:move|reschedule|postpone|انقل|اجل) (?:all |كل )?(?:the |my )?(?:overdue|المتاخر|المتاخره)(?: to (?:today|tomorrow))?$/.test(
        x,
      ) ||
      /^(?:delete|clear|remove|امسح|احذف) (?:all |كل )?(?:the |my )?(?:completed|done|finished|المكتمل|المكتمله|المنتهيه)(?: tasks)?$/.test(
        x,
      )
    ) {
      return true;
    }

    // Explicit, concise direct task addition ONLY when the user explicitly used an add verb
    // (never hijack conversational phrases like "I want to learn physics" or "عايز أفهم الدرس").
    const trimmedOriginal = rawLine.trim();
    const hasExplicitAddVerb =
      /^(?:(?:please|pls|plz|hey|hi|ok|can you|could you)\s+)*(?:add|new task|schedule|remind me to|create (?:a )?(?:task|reminder)|أضف|اضف|ضيف|سجل|فكرني|ذكرني)(?=\s|:|$)/iu.test(
        trimmedOriginal,
      );
    if (
      hasExplicitAddVerb &&
      !/[?؟]\s*$/.test(trimmedOriginal) &&
      /^(?:add|new task|أضف|اضف|ضيف|سجل)(?=\s|$)/i.test(raw) &&
      !/\b(?:habit|note|عادة|ملاحظة|ملاحظه)\b/i.test(raw) &&
      raw.length <= 120 &&
      !JOIN.test(raw) &&
      !/\b(?:if|unless|whenever|maybe|probably|figure out|somehow|once i|how to|why)\b|لو\s|إذا|اذا\s|ربما|يمكن/i.test(
        raw,
      )
    ) {
      const parsed = parseTaskInput(
        raw,
        this.deps.getSelectedDate(),
        this.islamicOn() ? this.deps.getPrayers() : undefined,
      );
      if (parsed.title.length >= 2) return true;
    }

    // Direct single-task actions ONLY when target task resolves unambiguously
    if (/^(?:unschedule|clear time(?: for)?|remove time(?: from)?|شيل وقت|امسح وقت|احذف وقت|الغي وقت)\s+/i.test(raw)) {
      return this.resolveTaskReferenceCleanly(raw);
    }
    if (/^(?:reopen|uncheck|uncomplete|افتح)\s+/i.test(raw)) {
      return this.resolveTaskReferenceCleanly(raw);
    }
    if (/^(?:finished|finish|complete|completed|خلصت|انهيت|أنهيت|انجزت|أنجزت)\s+/i.test(raw)) {
      return this.resolveTaskReferenceCleanly(raw);
    }
    if (/^(?:delete|remove|cancel|احذف|امسح|الغ|الغي|شيل)\s+/i.test(raw)) {
      return this.resolveTaskReferenceCleanly(raw);
    }
    if (/^(?:when (?:is|will i do|am i doing)|امتى|إمتى|متى)\s+(.+?)[?؟]*$/i.test(raw)) {
      const m = raw.match(/^(?:when (?:is|will i do|am i doing)|امتى|إمتى|متى)\s+(.+?)[?؟]*$/i);
      return Boolean(m && this.resolveTaskReferenceCleanly(m[1]));
    }
    if (
      /^(?:shift|push|delay|pull)\b.*\b(?:earlier|later|by\s+\d+)\b|^(?:أجل|اجل|قدم)(?=\s).*\d*\s*(?:د|س|دقيقة|دقيقه|ساعة|ساعه|نص)/i.test(
        raw,
      )
    ) {
      return this.resolveTaskReferenceCleanly(raw);
    }
    if (/^(?:move|reschedule|postpone|delay|انقل|اجل|أجل)\s+/i.test(raw)) {
      const parsed = parseTaskInput(
        raw,
        undefined,
        this.islamicOn() ? this.deps.getPrayers() : undefined,
      );
      const hasExplicitTarget =
        Boolean(this.parseTargetDate(raw)) ||
        parsed.got.at ||
        /^(?:postpone|delay|اجل|أجل)\s+/i.test(raw);
      return hasExplicitTarget && this.resolveTaskReferenceCleanly(raw);
    }
    const renameMatch =
      raw.match(/^(?:rename|retitle)\s+(.+?)\s+(?:to|as)\s+(.+)$/i) ||
      raw.match(/^(?:غير|غيّر)\s+اسم\s+(.+?)\s+(?:إلى|الى|لـ)\s+(.+)$/iu);
    if (renameMatch && renameMatch[2].trim()) {
      return this.resolveTaskReferenceCleanly(renameMatch[1]);
    }
    const splitMatch = raw.match(/^(?:split|break|قسم|قسّم)\s+(.+?)\s+(?:into|to|على|إلى|الى)\s+(\d+)/i);
    if (splitMatch && Number(splitMatch[2]) >= 2 && Number(splitMatch[2]) <= 8) {
      return this.resolveTaskReferenceCleanly(splitMatch[1]);
    }
    if (
      /^(?:change|update|make|set|increase|reduce|lower|خلي|اجعل|عدل|عدّل|غير|غيّر)\s+/i.test(
        raw,
      ) &&
      this.resolveTaskReferenceCleanly(raw)
    ) {
      const parsed = parseTaskInput(
        raw,
        undefined,
        this.islamicOn() ? this.deps.getPrayers() : undefined,
      );
      if (
        parsed.got.minutes ||
        parsed.got.priority ||
        parsed.got.at ||
        parsed.got.repeat ||
        Boolean(this.parseTargetDate(raw))
      ) {
        return true;
      }
    }

    return false;
  }
}
