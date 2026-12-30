/* Nazmli Local Assistant Engine
 * Offline, deterministic assistant layer ported directly from assistant-engine.js.
 * No external API, telemetry, or network requests.
 * Adapts cleanly to Nazmli Desktop's React + NazmliContext AppDataState model.
 */
import type {
  AppDataState,
  PrayerSchedule,
  TaskCategory,
  TaskItem,
  TaskPriority,
} from "../types/nazmli";
import { formatCountdown } from "./prayerTimes";

export const ASSISTANT_STATE_STORE = "nazmli_assistant_local_v2";
export const ASSISTANT_CHAT_STORE = "nazmli_assistant_chat_v2";

export interface AssistantChatMessage {
  who: "me" | "bot";
  message: string;
  at: number;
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
  startFocusSession: () => void;
  pauseFocusSession: () => void;
  goToFocusView: () => void;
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

interface ParsedTaskResult {
  title: string;
  on?: string;
  deadline?: string;
  at?: string;
  minutes?: number;
  priority?: TaskPriority;
  category: TaskCategory;
  got: {
    at: boolean;
    date: boolean;
    minutes: boolean;
    priority: boolean;
  };
}

const STOP = new Set(
  (
    "the a an my me to as is it on at for from of and task tasks that this please i mark set make done finished finish completed delete remove cancel move change reschedule postpone start begin focus pomodoro timer habit habits did it that one this one tomorrow today please can you could you just already now called " +
    "مهمه مهمتي المهمه من الي علي في الى انا ممكن خلصت انتهيت انجزت احذف امسح الغي انقل غير خلي ابدا بومودورو تركيز ركز عاده عادتي عملت دي ده هذه هذا ليها لها عليه عليها بكرة بكره غدا اليوم"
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

const MANAGE =
  "add|delete|remove|move|reschedule|postpone|change|rename|split|undo|see|show|start a|mark";

const PHRASES: Array<[RegExp, string]> = [
  [
    /^(?:i (?:want|need) to )?(?:focus|concentrate)(?: now| for a while)?$/,
    "start focus",
  ],
  [
    /^(?:what are my top priorities|what needs my attention|what should i tackle|what is most urgent|what's most urgent)$/,
    "what should i do",
  ],
  [
    /^(?:what(?:'s| is) coming up this week|what do i have this week|how does this week look)$/,
    "this week",
  ],
  // adding
  [
    /^(?:remind me to|don't let me forget(?: to)?|i (?:need|have) to remember to|(?:add|create|make) (?:me )?(?:a )?(?:new )?(?:task|reminder|to-?do)(?: (?:to|for|called|named))?:?) (.+)$/,
    "add $1",
  ],
  [
    /^(?:put|add|stick|throw) (.+?) (?:on|to|onto|in) (?:my |the )?(?:to-?do )?(?:list|tasks|planner)$/,
    "add $1",
  ],
  [
    /^(?:i(?:'d| would) like to|i(?:'d| would) love to|i want to|i(?:'m| am) going to|i(?:'m| am) supposed to|i(?:'m| am) meant to|need to|have to) (?!focus\b|concentrate\b)(.+)$/,
    "add $1",
  ],
  [
    /^(?:write down|log) (.+?) (?:on|in) (?:my )?(?:to-?do )?(?:list|planner|calendar)$/,
    "add $1",
  ],
  [
    /^(?:i (?:need|have|ought) to|i've got to|i gotta|i must|i should) (.+)$/,
    "add $1",
  ],
  // undo, help
  [
    /^(?:oops|go back|revert(?: that)?|take that back|undo (?:it|the last (?:one|thing|change)))$/,
    "undo",
  ],
  [
    /^(?:what can i (?:say|ask)|how do(?:es)? (?:i use (?:you|this)|this work))$/,
    "help",
  ],
  // lists and summaries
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
  // advice
  [
    /^(?:what (?:should|can|do) i (?:do|work on|start(?: with)?|tackle)(?: now| next| first)?|where (?:should|do) i (?:start|begin)|give me something to do|pick (?:a task|something)(?: for me)?|what(?:'s| is) (?:the )?most (?:important|urgent)(?: thing| task)?)$/,
    "what should i do",
  ],
  [
    /^(?:help me (?:plan|organi[sz]e)|organi[sz]e|sort out|plan)(?: out)? (?:my day|today)$/,
    "plan my day",
  ],
  // focus timer
  [
    /^(?:i (?:want|need) to focus|(?:let me |time to )?focus|start (?:studying|working|a (?:focus )?session)|(?:set|start|run) (?:a |the )?timer)$/,
    "start focus",
  ],
  // completing
  [
    /^(?:(?:i(?:'m| am)|we(?:'re| are)) (?:done|finished)(?: with)?|i(?:'ve| have| got)? (?:just )?(?:done|did|finished|completed)|(?:i(?:'m| am) )?done with|(?:check|tick|cross) off|wrapped up|finish off) (.+)$/,
    "finished $1",
  ],
  [/^(?:check|tick|cross) (.+?) off(?: (?:my |the )?list)?$/, "finished $1"],
  [
    /^(?:mark|set) (.+?) (?:as )?(?:done|complete[d]?|finished)$|^(.+?) is (?:done|finished|complete[d]?)$/,
    "finished $1$2",
  ],
  // deleting
  [
    /^(?:get rid of|drop|erase|trash|scrap|bin|kill|nuke) (.+)$|^take (.+?) off(?: (?:my |the )?list)?$/,
    "delete $1$2",
  ],
  [
    /^(?:delete|remove) (.+?) from (?:my |the )?(?:list|tasks|planner|calendar)$/,
    "delete $1",
  ],
  // moving and priority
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
];

const VERBS =
  "(?=(?:i finished|finished|mark|delete|remove|move|postpone|add|change|make|start|split)\\b)";
const JOIN = new RegExp(
  `\\s+(?:and then|and also|then|and|وبعدين|ثم)\\s+${VERBS}`,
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

function fmtMinutes(n: number): string {
  if (n >= 60) {
    const h = Math.floor(n / 60);
    const m = n % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  return `${n}m`;
}

function nextWeekdayISO(targetDay: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  const diff = (targetDay - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + (diff === 0 ? 7 : diff));
  return dateKey(d);
}

function detectCategory(raw: string): TaskCategory {
  const c = clean(raw);
  if (
    /(quran|prayer|fajr|dhuhr|asr|maghrib|isha|azkar|dhikr|tasbih|mosque|قران|صلاه|صلاة|فجر|ظهر|عصر|مغرب|عشاء|اذكار|أذكار|ذكر|تسبيح|مسجد|سنه|وتر|ضحى)/i.test(
      c,
    )
  ) {
    return "spiritual";
  }
  if (
    /(study|revision|revise|exam|biology|bio|math|physics|chemistry|read|reading|chapter|lecture|course|homework|assignment|مذاكره|امتحان|احياء|رياضيات|فيزياء|كيمياء|قراءه|فصل|محاضره|واجب|دراسه|درس)/i.test(
      c,
    )
  ) {
    return "study";
  }
  if (
    /(gym|workout|walk|run|doctor|dentist|call|mom|dad|family|groceries|shop|buy|clean|errand|رياضه|جيم|مشي|طبيب|مكالمه|امي|ابي|اهلي|عائله|شراء|تسوق|شخصي)/i.test(
      c,
    )
  ) {
    return "personal";
  }
  return "work";
}

export function parseTaskInput(
  rawInput: string,
  fallbackDate?: string,
): ParsedTaskResult {
  const raw = rawInput.replace(/[’‘]/g, "'").trim();
  let normalizedDigits = raw.replace(/[٠-٩]/g, (d) =>
    String("٠١٢٣٤٥٦٧٨٩".indexOf(d)),
  );
  let working = normalizedDigits.replace(
    /^(?:add\s+task|new\s+task|add|schedule|أضف\s+مهمة|اضف\s+مهمة|أضف|اضف|ضيف|سجل)\s*:?\s*/i,
    "",
  );
  const numberWords: Record<string, string> = {
    one: "1", two: "2", three: "3", four: "4", five: "5",
    six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  };
  normalizedDigits = normalizedDigits.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi,
    (word) => numberWords[word.toLowerCase()],
  );
  working = working.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi,
    (word) => numberWords[word.toLowerCase()],
  );

  const got = { at: false, date: false, minutes: false, priority: false };
  let dateStr: string | undefined;
  let timeStr: string | undefined;
  let minutes: number | undefined;
  let priority: TaskPriority | undefined;

  // 1. ISO date
  const isoMatch = working.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    dateStr = isoMatch[1];
    got.date = true;
    working = working.replace(isoMatch[0], " ");
  }

  // 2. Relative dates (EN & AR)
  if (!dateStr) {
    const c = clean(working);
    if (/(?:^| )(?:day after tomorrow|بعد بكره|بعد غد)(?= |$)/.test(c)) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + 2);
      dateStr = dateKey(d);
      got.date = true;
      working = working.replace(
        /\bday after tomorrow\b|بعد\s+بكر[ةه]|بعد\s+غد/gi,
        " ",
      );
    } else if (/(?:^| )(?:tomorrow|tmrw|بكره|غدا|غد)(?= |$)/.test(c)) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + 1);
      dateStr = dateKey(d);
      got.date = true;
      working = working.replace(
        /\b(?:tomorrow|tmrw)\b|بكر[ةه]|غدًا|غداً|غدا|غد/gi,
        " ",
      );
    } else if (/(?:^| )(?:today|tonight|اليوم|النهارده)(?= |$)/.test(c)) {
      dateStr = todayKey();
      got.date = true;
      working = working.replace(
        /\b(?:today|tonight)\b|اليوم|النهارد[ةه]/gi,
        " ",
      );
    } else {
      const relativeDays = c.match(/\bin\s+(\d{1,2})\s+(days?|weeks?)\b/);
      const relativeWeek = /\b(?:in|after)\s+a\s+week\b/.test(c);
      if (relativeDays || relativeWeek || /\bnext week\b/.test(c)) {
        const amount = relativeDays
          ? Number(relativeDays[1]) *
            (/weeks?/.test(relativeDays[2]) ? 7 : 1)
          : 7;
        if (amount > 0 && amount <= 366) {
          const d = new Date();
          d.setHours(12, 0, 0, 0);
          d.setDate(d.getDate() + amount);
          dateStr = dateKey(d);
          got.date = true;
          working = working.replace(
            /\bin\s+\d{1,2}\s+(?:days?|weeks?)\b|\b(?:in|after)\s+a\s+week\b|\bnext week\b/i,
            " ",
          );
        }
      }
      if (!dateStr) {
        for (const wd of WEEKDAYS) {
          const hit = wd.keys.find((k) =>
            new RegExp(`(?:^| )${k}(?= |$)`).test(c),
          );
          if (hit) {
            dateStr = nextWeekdayISO(wd.day);
            got.date = true;
            working = working.replace(
              new RegExp(
                `(?:\\b(?:on|this|next)\\s+)?\\b(?:sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)\\b|(?:يوم\\s+|لـ|لل)?(?:الأحد|الاحد|أحد|احد|الإثنين|الاثنين|إثنين|اثنين|الثلاثاء|ثلاثاء|الأربعاء|الاربعاء|أربعاء|اربعاء|الخميس|خميس|الجمعة|الجمعه|جمعة|جمعه|السبت|سبت)`,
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

  // 3. Time parsing (24h HH:mm, 12h 5pm / 5:30pm, Arabic الساعة 5 مساءً)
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
      let h = Number(h12[1]);
      const mer = h12[2].toLowerCase();
      if (/(pm|م|مساء)/.test(mer) && h < 12) h += 12;
      if (/(am|ص|صباح)/.test(mer) && h === 12) h = 0;
      if (h >= 0 && h <= 23) {
        timeStr = `${pad2(h)}:00`;
        got.at = true;
        working = working.replace(h12[0], " ");
      }
    } else {
      const arClock = working.match(
        /(?:الساعة|الساعه|ساعة|ساعه)\s+(\d{1,2})\b/i,
      );
      if (arClock) {
        const h = Number(arClock[1]);
        if (h >= 0 && h <= 23) {
          timeStr = `${pad2(h)}:00`;
          got.at = true;
          working = working.replace(arClock[0], " ");
        }
      }
    }
  }

  // 4. Duration parsing
  const durEn = working.match(
    /(?:for\s+)?\b(\d+(?:\.\d+)?)\s*(min|mins|minute|minutes|m|hr|hrs|hour|hours|h|دقيقة|دقيقه|دقايق|دقائق|د|ساعة|ساعه|ساعات)\b/i,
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
  } else if (/\bhalf an hour\b|نص\s*ساع[ةه]|نصف\s*ساع[ةه]/i.test(working)) {
    minutes = 30;
    got.minutes = true;
    working = working.replace(
      /\bhalf an hour\b|نص\s*ساع[ةه]|نصف\s*ساع[ةه]/gi,
      " ",
    );
  } else if (/\bsaa?tain\b|ساعتين/i.test(working)) {
    minutes = 120;
    got.minutes = true;
    working = working.replace(/ساعتين/gi, " ");
  } else if (/\b(?:an|one) hour\b|(?<!\d)\sساع[ةه]\s/i.test(working)) {
    minutes = 60;
    got.minutes = true;
    working = working.replace(/\b(?:an|one) hour\b/gi, " ");
  }

  // 5. Priority parsing
  if (/\b(?:low priority|low|minor|not important)\b|منخفض[ةه]|مش\s*مهم[ةه]?/i.test(working)) {
    priority = "low";
    got.priority = true;
    working = working.replace(
      /\b(?:low priority|minor|not important)\b|أولوية منخفضة|اولويه منخفضه|منخفض[ةه]|مش\s*مهم[ةه]?/gi,
      " ",
    );
  } else if (
    /\b(?:high priority|top priority|urgent|important|critical|asap|high)\b|عاجل[ةه]?|أولوية عالية|اولويه عاليه|مهم[ةه]?(?!\s+جديد)|عال[ييةه]/i.test(
      working,
    )
  ) {
    priority = "high";
    got.priority = true;
    working = working.replace(
      /\b(?:high priority|top priority|urgent|important|critical|asap)\b|أولوية عالية|اولويه عاليه|عاجل[ةه]?|عال[ييةه]/gi,
      " ",
    );
  } else if (
    /\b(?:medium priority|normal)\b|متوسط[ةه]|عادي[ةه]?/i.test(working)
  ) {
    priority = "medium";
    got.priority = true;
    working = working.replace(
      /\b(?:medium priority|normal)\b|أولوية متوسطة|اولويه متوسطه|متوسط[ةه]|عادي[ةه]?/gi,
      " ",
    );
  }

  const title = working
    .replace(/\b(?:for|at|on|by|to|in)\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, "")
    .trim();

  return {
    title,
    on: got.at ? dateStr || fallbackDate || todayKey() : undefined,
    deadline: !got.at ? dateStr : undefined,
    at: timeStr,
    minutes,
    priority,
    category: detectCategory(title || raw),
    got,
  };
}

export function loadAssistantTranscript(): AssistantChatMessage[] {
  try {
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
              "Hi — I'm Nazmli Assistant. Ask in everyday English to add, finish, move, rename, or prioritize tasks, plan your day, or check prayer times. Type “help” for examples.",
          };
        }
        if (entry.message.includes("أنا مساعد نظملي المحلي")) {
          return {
            ...entry,
            message:
              "مرحباً — أنا مساعد نظملي. أستطيع تنظيم مهامك، ومراجعة مواقيت الصلاة وضغط العمل، ومساعدتك في تخطيط يومك. اكتب «مساعدة» لعرض الأوامر.",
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
    localStorage.removeItem(ASSISTANT_CHAT_STORE);
  } catch {
    // ignore storage errors
  }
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

  public getGreeting(): AssistantChatMessage {
    return {
      who: "bot",
      message: this.sayText(
        "Hi — I'm Nazmli Assistant. Ask in everyday English to add, finish, move, rename, or prioritize tasks, plan your day, or check prayer times. Type “help” for examples.",
        "مرحباً — أنا مساعد نظملي. أستطيع تنظيم مهامك، ومراجعة مواقيت الصلاة وضغط العمل، ومساعدتك في تخطيط يومك. اكتب «مساعدة» لعرض الأوامر.",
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
    }

    this.flush();
  }

  private respondToUnknown(input: string): void {
    const x = clean(input);
    if (/\b(i am|im|i m|i'm) (tired|exhausted|overwhelmed|stressed|burnt out|burned out|bored)\b/.test(x)) {
      this.say(
        "bot",
        this.sayText(
          "Sounds like you could use a lighter next step. I can find something small to work on, check what's urgent, or help reorganize your tasks. I haven't changed anything.",
          "يبدو أنك تحتاج إلى خطوة أخف. أستطيع اقتراح مهمة صغيرة أو مراجعة العاجل أو ترتيب مهامك. لم أغيّر أي شيء.",
        ),
      );
      return;
    }
    this.say(
      "bot",
      this.sayText(
        `I didn't recognize that as a planner command, so I haven't changed anything. You can ask me about your tasks or schedule, or say “add ${input.replace(/[\n\r]/g, " ").slice(0, 80)}” if you want it added.`,
        "لم أفهم الطلب كأمر في المخطط، لذلك لم أغيّر أي شيء. يمكنك سؤالي عن مهامك أو جدولك، أو طلب إضافة المهمة بوضوح.",
      ),
    );
  }

  private isAr(): boolean {
    return this.deps.getData().preferences.language === "ar";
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
      localStorage.setItem(
        ASSISTANT_CHAT_STORE,
        JSON.stringify(list.slice(-80)),
      );
    } catch {
      // ignore storage errors
    }
  }

  private say(who: "me" | "bot", message: string): void {
    const entry: AssistantChatMessage = {
      who,
      message: String(message),
      at: Date.now(),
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
      if (this.state.history.length > 10) this.state.history.shift();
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
        "تم التراجع. أعدت بيانات التخطيط إلى حالتها السابقة.",
      ),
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

      // Mark every member of an overlap cluster, not just adjacent pairs.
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
          const priority = (p: TaskPriority) => p === "high" ? 3 : p === "medium" ? 2 : 1;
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
          // Keep the task visible in the plan, but explicitly mark it as overflow.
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
        if (q.includes(name)) return { task, score: 100 + name.length };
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
          "I found a few possible matches: " +
            top.map((t, i) => `${i + 1}) “${t.title}”`).join(", ") +
            ". Which one?",
          "وجدت أكثر من مهمة محتملة: " +
            top.map((t, i) => `${i + 1}) «${t.title}»`).join("، ") +
            ". تقصد أي واحدة؟",
        ),
      );
      return null;
    }
    this.say(
      "bot",
      this.sayText(
        "I couldn't match that to a task. Try using a few words from its exact name.",
        "لم أتعرف على المهمة. جرّب كتابة كلمتين أو ثلاث من اسمها.",
      ),
    );
    return null;
  }

  private referencedTask(text: string): TaskItem | null {
    const original = text.trim();
    const pronoun = /\b(?:it|that|this|that one|the task|its|them)\b|(?:^|\s)(?:دي|ده|المهمه|المهمة|هي|هو|عليها|عليه)(?:\s|$)/i.test(clean(original));
    if (pronoun && this.state.lastTaskId && !this.state.forced) {
      const explicit = this.matchTasks(original);
      if (!explicit.length) {
        const previous = this.findId(this.state.lastTaskId);
        if (previous) return previous;
      }
    }

    let reference = original
      .replace(/^(?:please\s+)?(?:move|reschedule|postpone|delay|delete|remove|cancel|finish|complete|mark|update|change|edit|rename|make|set)\s+/i, "")
      .replace(/^(?:the\s+)?(?:task\s+)?/i, "")
      .replace(/\s+(?:to|until|till|for)\s+(?:tomorrow|today|tonight|next\s+\w+|\w+day|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b.*$/i, "")
      .replace(/\s+(?:(?:at|for|to)\s+)?\d+(?::\d+)?\s*(?:am|pm|hours?|hrs?|minutes?|mins?)\b.*$/i, "")
      .replace(/\s+(?:high|low|medium|urgent|important)\s+priority\b.*$/i, "")
      .trim();
    return this.chooseTask(reference || original);
  }

  private askConfirm(message: string, action: () => void): void {
    this.state.pending = { action };
    this.say(
      "bot",
      message +
        "\n" +
        this.sayText(
          "Reply yes to confirm or no to cancel.",
          "اكتب نعم للتأكيد أو لا للإلغاء.",
        ),
    );
  }

  private handleConfirmation(x: string): boolean {
    if (!this.state.pending) return false;
    if (/^(yes|yeah|yep|confirm|do it|نعم|ايوه|اه|تمام|اكد)$/i.test(x.trim())) {
      const action = this.state.pending.action;
      this.state.pending = null;
      action();
      return true;
    }
    if (/^(no|nope|cancel|forget that|never mind|nevermind|لا|الغاء|خلاص)$/i.test(x.trim())) {
      this.state.pending = null;
      this.say(
        "bot",
        this.sayText(
          "Cancelled. Nothing was changed.",
          "تم الإلغاء. لم أغيّر أي شيء.",
        ),
      );
      return true;
    }
    this.say(
      "bot",
      this.sayText(
        "I still have that action waiting. Reply “yes” to confirm or “no” to cancel; nothing has changed yet.",
        "ما زال الإجراء ينتظر التأكيد. اكتب «نعم» للتأكيد أو «لا» للإلغاء؛ لم يتغير شيء بعد.",
      ),
    );
    return true;
  }

  private botAddTask(raw: string): void {
    const parsed = parseTaskInput(raw, this.deps.getSelectedDate());
    if (!parsed.title) {
      this.say("bot", this.sayText(
        "What should I call the task? Try “Add biology revision for tomorrow”.",
        "ما اسم المهمة التي تريد إضافتها؟"
      ));
      return;
    }

    // A shared date/time/duration applies to every item in a coordinated add.
    // Split only simple conjunctions; never split commas or arbitrary prose.
    const titles = parsed.title
      .split(/\s+(?:and|&)\s+/i)
      .map((part) => part.trim())
      .filter(Boolean);
    if (titles.length > 4) {
      this.say("bot", "That looks like a long list. Add up to four tasks at a time so I can keep each one clear.");
      return;
    }

    const dueDate = parsed.on || parsed.deadline || this.deps.getSelectedDate() || todayKey();
    const durationMin = parsed.minutes ?? 30;
    const priority = parsed.priority ?? "medium";
    this.snapshot();
    const added: TaskItem[] = titles.map((title) => this.deps.addTask({
      title: title.replace(/^[,;\s]+|[,;\s]+$/g, ""),
      dueDate,
      startTime: parsed.at,
      durationMin,
      priority,
      category: detectCategory(title),
    }));
    const last = added[added.length - 1];
    if (last) this.state.lastTaskId = last.id;
    this.persistState();
    this.deps.onSelectDate(dueDate);

    const details = `${this.fmtDate(dueDate)}${parsed.at ? ` at ${parsed.at}` : ""} · ${fmtMinutes(durationMin)}`;
    this.say("bot", this.sayText(
      added.length === 1
        ? `Added “${added[0].title}” · ${details}.`
        : `Added ${added.length} tasks: ${added.map((t) => `“${t.title}”`).join(", ")} · ${details}.`,
      added.length === 1
        ? `تمت إضافة «${added[0].title}» · ${details}.`
        : `تمت إضافة ${added.length} مهام: ${added.map((t) => `«${t.title}»`).join("، ")} · ${details}.`
    ));
  }

  private listTasks(pool: TaskItem[], heading: string): void {
    if (!pool.length) {
      this.say(
        "bot",
        heading + "\n" + this.sayText("Nothing here.", "لا توجد مهام هنا."),
      );
      return;
    }
    const lines = pool.slice(0, 30).map((t, i) => {
      return `${i + 1}. ${t.title} · ${fmtMinutes(t.durationMin || 30)}${t.priority === "high" ? " · !" : ""}${
        t.dueDate
          ? " · " + this.sayText("due ", "الموعد ") + this.fmtDate(t.dueDate)
          : ""
      }`;
    });
    this.say(
      "bot",
      heading +
        "\n" +
        lines.join("\n") +
        (pool.length > 30 ? `\n… ${pool.length - 30} more` : ""),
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
    this.say(
      "bot",
      this.sayText(
        `You have ${open.length} open task${open.length === 1 ? "" : "s"} and ${done.length} completed. That's ${fmtMinutes(totalMinutes)} of remaining work. ${urgent} high-priority, ${dueToday} due today, ${overdue} overdue.`,
        `لديك ${open.length} مهمة مفتوحة و${done.length} مكتملة. المتبقي نحو ${fmtMinutes(totalMinutes)} من العمل. منها ${urgent} عالية الأولوية، و${dueToday} موعدها اليوم، و${overdue} متأخرة.`,
      ),
    );
  }

  private nextTask(): void {
    const now = new Date();
    const key = todayKey();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const blocks = this.buildScheduleBlocks().filter(
      (b) => b.key > key || (b.key === key && b.to > nowMin),
    );
    if (!blocks.length) {
      this.say(
        "bot",
        this.sayText(
          "I couldn't find a scheduled next task. Add tasks or check your available hours.",
          "لم أجد مهمة قادمة في الجدول. أضف مهام أو راجع ساعاتك المتاحة.",
        ),
      );
      return;
    }
    const b = blocks[0];
    this.state.lastTaskId = b.task.id;
    this.persistState();
    this.say(
      "bot",
      this.sayText(
        `Your next task is “${b.task.title}” on ${this.fmtDate(b.key)} at ${toTime(b.from)} (${fmtMinutes(b.to - b.from)}).`,
        `مهمتك القادمة «${b.task.title}» ${this.fmtDate(b.key)} الساعة ${toTime(b.from)} (${fmtMinutes(b.to - b.from)}).`,
      ),
    );
  }

  private insights(): void {
    const open = this.openTasks();
    const overdue = open.filter((t) => t.dueDate && t.dueDate < todayKey());
    const today = this.scheduleBlocksForDay(todayKey());
    const collisions = today.filter((b) => b.overlap);
    const risk = this.atRisk();
    const total = open.reduce((n, t) => n + (Number(t.durationMin) || 0), 0);
    const lines: string[] = [];
    if (overdue.length) {
      lines.push(
        this.sayText(
          `${overdue.length} overdue task(s): ${overdue.map((t) => t.title).join(", ")}.`,
          `لديك ${overdue.length} مهمة متأخرة: ${overdue.map((t) => t.title).join("، ")}.`,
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
          `These tasks may not fit inside your working hours: ${risk.map((t) => t.title).join(", ")}.`,
          `قد لا تتسع ساعات العمل لهذه المهام: ${risk.map((t) => t.title).join("، ")}.`,
        ),
      );
    }
    if (total > 8 * 60) {
      lines.push(
        this.sayText(
          `Your open workload is ${fmtMinutes(total)}. Consider splitting large tasks or moving low-priority work.`,
          `إجمالي العمل المفتوح ${fmtMinutes(total)}. فكّر في تقسيم المهام الكبيرة أو تأجيل الأقل أولوية.`,
        ),
      );
    }
    if (!lines.length) {
      lines.push(
        this.sayText(
          "No obvious scheduling problems found. Keep your plan realistic and leave room for unexpected work.",
          "لم أجد مشكلة واضحة في الجدول. حافظ على واقعية الخطة واترك وقتًا للطوارئ.",
        ),
      );
    }
    const high = open
      .filter((t) => t.priority === "high")
      .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
    if (high.length) {
      lines.push(
        this.sayText(
          "A good place to start: " + high[0].title + ".",
          "اقتراح للبدء: " + high[0].title + ".",
        ),
      );
    }
    this.say("bot", lines.join("\n"));
  }

  private showDay(key: string): void {
    const blocks = this.scheduleBlocksForDay(key);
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
    this.say(
      "bot",
      this.fmtDate(key) +
        "\n" +
        blocks
          .map((b) => `• ${toTime(b.from)}–${toTime(b.to)}  ${b.task.title}`)
          .join("\n"),
    );
    if (blocks[0]) {
      this.state.lastTaskId = blocks[0].task.id;
      this.persistState();
    }
  }

  private parseTargetDate(text: string): string {
    const p = parseTaskInput(text);
    if (p.on || p.deadline) return p.on || p.deadline || "";
    const n = clean(text);
    const has = (list: string) =>
      new RegExp(`(?:^| )(?:${list})(?= |$)`).test(n);
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    if (has("day after tomorrow|بعد بكره|بعد غد"))
      base.setDate(base.getDate() + 2);
    else if (has("tomorrow|tmrw|بكره|غدا|غد")) base.setDate(base.getDate() + 1);
    else if (has("today|tonight|اليوم|النهارده")) return todayKey();
    else return "";
    return dateKey(base);
  }

  private moveTask(text: string): boolean {
    const t = this.referencedTask(text);
    if (!t) return true;
    const parsed = parseTaskInput(text);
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
          `Where should I move “${t.title}”? For example: “move it to tomorrow” or “move it to 6pm tomorrow”.`,
          `إلى متى أنقل «${t.title}»؟ مثال: «انقلها لبكرة» أو «انقلها الساعة 6 مساءً بكرة».`,
        ),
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
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + 1);
      targetDate = dateKey(d);
      this.deps.updateTask(t.id, { dueDate: targetDate });
    }
    this.state.lastTaskId = t.id;
    this.persistState();
    if (targetDate) this.deps.onSelectDate(targetDate);
    this.say(
      "bot",
      this.sayText(`Moved “${t.title}”.`, `تم نقل «${t.title}».`) +
        (targetDate ? " " + this.fmtDate(targetDate) : "") +
        (hasTime && parsed.at ? ` · ${parsed.at}` : ""),
    );
    return true;
  }

  private changeTask(text: string): boolean {
    const t = this.referencedTask(text);
    if (!t) return true;

    const rename = text.match(/^(?:call|name)\s+(?:it|that|this)\s+(.+)$/i)
      || text.match(/^(?:rename|retitle)\s+(?:it|that|this)\s+(?:to|as)\s+(.+)$/i);
    if (rename?.[1]?.trim()) {
      const title = rename[1].trim().replace(/[.!?]+$/, "");
      const oldTitle = t.title;
      this.snapshot();
      this.deps.updateTask(t.id, { title, category: detectCategory(title) });
      this.state.lastTaskId = t.id;
      this.persistState();
      this.say("bot", `Renamed “${oldTitle}” to “${title}”.`);
      return true;
    }

    const p = parseTaskInput(text);
    const patch: Partial<TaskItem> = {};
    let changed = false;

    if (p.got.minutes && p.minutes) {
      patch.durationMin = p.minutes;
      changed = true;
    }
    if (p.got.priority && p.priority) {
      patch.priority = p.priority;
      changed = true;
    }
    const date = this.parseTargetDate(text);
    if (date) {
      patch.dueDate = date;
      changed = true;
    }
    if (p.got.at && p.at) {
      patch.startTime = p.at;
      changed = true;
    }

    if (!changed) {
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
      this.sayText(`Updated “${t.title}”.`, `تم تحديث «${t.title}».`),
    );
    return true;
  }

  private addHabitFromText(text: string): boolean {
    const m =
      text.match(
        /(?:add|create|new|أضف|اضف|ضيف|انشئ|إنشاء)\s+(?:a\s+)?(?:new\s+)?(?:habit|عادة)\s*:?[\s-]*(.+)$/iu,
      ) || text.match(/(?:عادة|habit)\s+(.+)$/iu);
    if (!m || !m[1].trim()) return false;
    const name = m[1].trim().replace(/[.؟?]+$/, "");
    const lists = this.deps.getData().habitLists;
    const listId = lists[0]?.id || "general";
    const cat = detectCategory(name);
    this.snapshot();
    this.deps.addHabit(name, name, cat, 7, listId, cat === "spiritual");
    this.say(
      "bot",
      this.sayText(`Added the habit “${name}”.`, `تمت إضافة العادة «${name}».`),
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
    return `• ${r.t.title} (${fmtMinutes(r.t.durationMin || 30)}${r.why ? " · " + r.why : ""})`;
  }

  private atRisk(): TaskItem[] {
    const blocks = this.buildScheduleBlocks();
    const today = todayKey();
    return this.openTasks()
      .filter((t) => t.dueDate && t.dueDate >= today)
      .filter((t) => {
        const assigned = blocks.filter((b) => b.task.id === t.id);
        return !assigned.length || assigned.some((b) => b.outsideHours || b.overlap);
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
          "That was everything that's open.",
          "هذه كل المهام المفتوحة.",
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
          `Nothing fits fully in ${fmtMinutes(minutes || 30)}. Spend it starting this:`,
          `لا توجد مهمة تكتمل في ${fmtMinutes(minutes || 30)}. ابدأ في هذه:`,
        )
      : this.sayText("I'd do this:", "أقترح هذه:");
    this.say("bot", head + "\n" + this.formatLine(pick));
    return true;
  }

  private briefing(): boolean {
    const top = this.rank().slice(0, 3);
    const risk = this.atRisk();
    if (!top.length) {
      this.say(
        "bot",
        this.sayText("Nothing is open. You're clear.", "لا توجد مهام مفتوحة."),
      );
      return true;
    }
    let out =
      this.sayText("Focus on these:", "ركّز على هذه:") +
      "\n" +
      top.map((r) => this.formatLine(r)).join("\n");
    if (risk.length) {
      out +=
        "\n" +
        this.sayText("Tight schedule today for: ", "الوقت ضيق اليوم لـ: ") +
        risk.map((t) => t.title).join(this.sayText(", ", "، "));
    }
    this.say("bot", out);
    return true;
  }

  private smart(raw: string): boolean {
    const x = clean(raw)
      .replace(/(half an hour|نص ساعه)/, "30 minutes")
      .replace(/(an hour|عندي ساعه|معايا ساعه)$/, (m) =>
        /^an/.test(m) ? "1 hour" : m.replace("ساعه", "1 ساعه"),
      );
    let m: RegExpMatchArray | null;

    const last = this.state.suggested;
    if (
      last &&
      /^(something else|another( one)?|not that( one)?|skip( it)?|no the other one|the other one|حاجه تانيه|غيرها|مش دي)$/.test(
        x,
      )
    ) {
      return this.recommend(this.state.minutes, [
        ...this.state.skipped,
        last.t.id,
      ]);
    }
    if (last && /^(why|why that( one)?|why did you (choose|pick) that( one)?|why this( one)?|ليه|اشمعنا)$/.test(x)) {
      this.say(
        "bot",
        this.sayText(
          `“${last.t.title}” ranks first of what I considered: ${last.why || "nothing more urgent is open"}.`,
          `«${last.t.title}» الأولى بين المهام التي قارنتها: ${last.why || "لا يوجد ما هو أعجل"}.`,
        ),
      );
      return true;
    }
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
          "Due in the next 7 days, including overdue:",
          "المطلوب خلال 7 أيام، مع المتأخر:",
        ),
      );
      return true;
    }
    if (
      (m = raw.match(
        /^(?:rename|غير اسم|غيّر اسم)\s+(.+?)\s+(?:to|إلى|الى|لـ)\s+(.+)$/i,
      ))
    ) {
      const t = this.referencedTask(m[1]);
      if (!t) return true;
      this.snapshot();
      const old = t.title;
      const nextTitle = m[2].trim();
      this.deps.updateTask(t.id, { title: nextTitle });
      this.state.lastTaskId = t.id;
      this.persistState();
      this.say(
        "bot",
        this.sayText(
          `Renamed “${old}” to “${nextTitle}”.`,
          `تم تغيير اسم «${old}» إلى «${nextTitle}».`,
        ),
      );
      return true;
    }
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
    if (
      (m = x.match(
        /(?:i (?:only )?(?:have|got)|only have|عندي|معايا|فاضي) (\d+) ?(min|minute|minutes|hour|hours|دقيقه|دقايق|ساعه|ساعات)(?: |$)/,
      ))
    ) {
      return this.recommend(Number(m[1]) * (/^(hour|ساع)/.test(m[2]) ? 60 : 1));
    }
    if (/^(i don t know what to do|i have no idea where to start|where do i even start)$/.test(x)) {
      return this.recommend();
    }
    if (/^(i have (a lot|too much|so much) to do|there s too much to do|i m swamped)$/.test(x)) {
      this.taskSummary();
      this.say(
        "bot",
        this.sayText(
          "I can help you choose what to tackle first or find something that fits the time you have.",
          "أستطيع مساعدتك في اختيار ما تبدأ به أو إيجاد مهمة تناسب وقتك.",
        ),
      );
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
      /(at risk|will i (make|miss)|can i finish everything|هلحق|هيفوتني)/.test(
        x,
      )
    ) {
      const r = this.atRisk();
      if (r.length) {
        this.listTasks(
          r,
          this.sayText(
            "The schedule doesn't fit these cleanly inside your working hours:",
            "الجدول لا يغطي هذه المهام ضمن ساعاتك المتاحة:",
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
          `أقسم «${t.title}» إلى ${n} أجزاء، كل جزء ${fmtMinutes(each)}؟`,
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
          this.say("bot", this.sayText("Done.", "تم."));
        },
      );
      return true;
    }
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
          this.say("bot", this.sayText("Moved.", "تم النقل."));
        },
      );
      return true;
    }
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
          this.deps.replaceTasks(
            this.deps.getData().tasks.filter((t) => !t.completed),
          );
          this.say("bot", this.sayText("Cleared.", "تم المسح."));
        },
      );
      return true;
    }
    return false;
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
      /^(help|commands|what can you do|مساعدة|ساعدني|الاوامر|اوامر)$/i.test(x)
    ) {
      this.say(
        "bot",
        this.sayText(
          "Here are some things you can ask me:\n• “I need to study biology for 90 minutes tomorrow”\n• “I'm done with biology”\n• “Could you delete biology?” (I'll ask first)\n• “Push my appointment to Friday at 5pm”\n• “Make biology high priority”\n• “What's my next task?” / “Next prayer?”\n• “Show my tasks” / “What's due tomorrow?”\n• “How much work do I have left?”\n• “How much free time do I have?”\n• “Check my schedule”\n• “Start a focus session”\n• “What should I do now?” / “I have 30 minutes”\n• “Plan my day” / “Will I miss anything?”\n• “Something else” / “Why?”\n• “What's due this week?”\n• “Rename biology to genetics”\n• “When is biology?”\n• “Split biology into 3”\n• “Move all overdue to tomorrow”\n• “When I say bio I mean biology”\n• “Undo”",
          "إليك بعض الأوامر التي يمكنك تجربتها:\n• «أضف مذاكرة أحياء 90 دقيقة بكرة»\n• «خلصت الأحياء»\n• «احذف الأحياء» (سأطلب التأكيد)\n• «انقلها للجمعة الساعة 5»\n• «اجعلها أولوية عالية»\n• «ما مهمتي القادمة؟» / «متى الصلاة القادمة؟»\n• «اعرض مهامي» / «إيه المطلوب النهارده؟»\n• «فاضل عليّ شغل قد إيه؟»\n• «عندي وقت فاضي قد إيه؟»\n• «راجع جدولي»\n• «ابدأ جلسة تركيز»\n• «أعمل إيه دلوقتي؟» / «عندي 30 دقيقة»\n• «رتب يومي» / «هلحق؟»\n• «حاجة تانية» / «ليه؟» / «الأسبوع ده»\n• «قسم الأحياء على 3»\n• «لما أقول bio قصدي الأحياء»\n• «تراجع»",
        ),
      );
      return true;
    }
    if (
      /^(hi|hello|hey|مرحبا|اهلا|السلام عليكم|ازيك|إزيك|صباح الخير|مساء الخير)$/i.test(
        x,
      )
    ) {
      this.say(
        "bot",
        this.sayText(
          "Hey. I can check your workload, plan your day, and make changes to your tasks. What are we sorting out?",
          "أهلًا. أقدر أراجع ضغط المهام، وأرتب يومك، وأعدّل مهامك. نبدأ بإيه؟",
        ),
      );
      return true;
    }
    if (/^(thanks|thank you|شكرا|متشكر|تسلم)$/i.test(x)) {
      this.say("bot", this.sayText("You're welcome.", "العفو."));
      return true;
    }

    // Prayer times query (preserving Nazmli Desktop feature)
    if (
      /(next prayer|prayer time|prayers|fajr|dhuhr|asr|maghrib|isha|صلاه|الصلاه|اذان|مواقيت|فجر|ظهر|عصر|مغرب|عشاء)/i.test(
        x,
      ) &&
      !/^(add|أضف|اضف|ضيف|سجل)\b/i.test(raw)
    ) {
      const p = this.deps.getPrayers();
      this.say(
        "bot",
        this.sayText(
          `Next prayer is ${p.nextPrayer.label} at ${p.nextPrayer.time} (in ${formatCountdown(p.nextPrayer.minutesUntil)}).`,
          `الصلاة القادمة هي ${p.nextPrayer.labelAr} الساعة ${p.nextPrayer.time} (بعد ${formatCountdown(p.nextPrayer.minutesUntil, true)}).`,
        ),
      );
      return true;
    }

    // Open / free hours query (preserving Nazmli Desktop feature)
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
        .map((block) => ({ from: Math.max(s, block.from), to: Math.min(e, block.to) }))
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
          `لديك حوالي ${fmtMinutes(freeMin)} متاحة يوم ${this.fmtDate(targetDate)} بين ${d.workingHours.start}–${d.workingHours.end}.`,
        ),
      );
      return true;
    }

    // Questions and summaries
    if (
      /(how many|workload|how much.*(left|work)|remaining tasks|task summary|ملخص|فاضل|متبقي|عدد المهام|قد ايه.*(شغل|مهام)|كام مهمه)/i.test(
        raw,
      )
    ) {
      this.taskSummary();
      return true;
    }
    if (
      /(what.*(next|should i do)|next task|up next|مهمتي القادمه|المهمة القادمة|اعمل ايه دلوقتي|أعمل ايه دلوقتي|ابدأ بإيه|ابدا بايه)/i.test(
        raw,
      )
    ) {
      this.nextTask();
      return true;
    }
    if (
      /(check.*(schedule|plan)|review.*(schedule|plan)|overload|behind|too much|مشاكل.*(جدول|مهام)|راجع.*(جدول|خطة)|مضغوط|متأخر|الجدول.*(تمام|كويس))/i.test(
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
      this.listTasks(
        finished ? this.doneTasks() : this.openTasks(),
        this.sayText(
          finished ? "Completed tasks:" : "Open tasks:",
          finished ? "المهام المكتملة:" : "المهام المفتوحة:",
        ),
      );
      return true;
    }
    if (
      /(what.*(due|deadline)|due today|المطلوب.*اليوم|مواعيد.*اليوم|ايه.*عليا.*اليوم)/i.test(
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

    if (
      /(add|create|new).*(habit)|(?:أضف|اضف|ضيف|انشئ).*عادة/i.test(raw) &&
      this.addHabitFromText(raw)
    ) {
      return true;
    }
    if (/^(add|new task|أضف|اضف|ضيف|سجل)(?=\s|$)/i.test(raw)) {
      this.botAddTask(raw);
      return true;
    }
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
          `Marked “${t.title}” as completed. Nice — one less thing hanging over you.`,
          `تم تسجيل «${t.title}» كمهمة مكتملة. مهمة أقل تشغل بالك.`,
        ),
      );
      return true;
    }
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
          );
        },
      );
      return true;
    }
    const contextualRename = raw.match(/^(?:call|name)\s+(?:it|that|this)\s+(.+)$/i);
    if (contextualRename && this.state.lastTaskId) {
      const task = this.findId(this.state.lastTaskId);
      const newTitle = contextualRename[1].trim().replace(/[.!?]+$/, "");
      if (task && newTitle) {
        const oldTitle = task.title;
        this.snapshot();
        this.deps.updateTask(task.id, { title: newTitle, category: detectCategory(newTitle) });
        this.state.lastTaskId = task.id;
        this.persistState();
        this.say("bot", `Renamed “${oldTitle}” to “${newTitle}”.`);
        return true;
      }
    }
    const rename = raw.match(/^(?:rename|ren[a]me|retitle)\s+(.+?)\s+(?:to|as)\s+(.+)$/i)
      || raw.match(/^change\s+(?:the\s+)?name\s+of\s+(.+?)\s+to\s+(.+)$/i);
    if (rename) {
      const task = this.referencedTask(rename[1]);
      const newTitle = rename[2].trim().replace(/[.!?]+$/, "");
      if (!task) return true;
      if (!newTitle) {
        this.say("bot", `What should I rename “${task.title}” to?`);
        return true;
      }
      this.snapshot();
      this.deps.updateTask(task.id, { title: newTitle, category: detectCategory(newTitle) });
      this.state.lastTaskId = task.id;
      this.persistState();
      this.say("bot", `Renamed “${task.title}” to “${newTitle}”.`);
      return true;
    }
    if (/^(move|reschedule|postpone|delay|انقل|اجل|أجل|أخر|اخر)/i.test(raw)) {
      return this.moveTask(raw);
    }
    if (
      /^(change|update|make|set|increase|reduce|خلي|اجعل|عدل|عدّل|غير|غيّر)/i.test(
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
    if (
      /^(pause|stop|وقف|اوقف|أوقف)(?=\s).*(timer|pomodoro|focus|مؤقت|بومودورو|تركيز)/i.test(
        raw,
      )
    ) {
      this.deps.pauseFocusSession();
      this.say("bot", this.sayText("Timer paused.", "تم إيقاف المؤقت مؤقتًا."));
      return true;
    }
    if (
      /^(it|that|this|دي|ده|المهمه|المهمة)\b/i.test(raw) &&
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
        );
        return true;
      }
    }
    if (/^(add|new task|schedule|أضف|اضف|ضيف|سجل)\b/i.test(raw)) {
      this.botAddTask(raw);
      return true;
    }
    if (/\b(i am|im|i m|i'm) (tired|exhausted|overwhelmed|stressed|burnt out|burned out|bored)\b/i.test(raw)) {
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
        this.sayText(
          "I'm focused on your tasks, schedule, Focus sessions, and prayer times. Try “What's my next task?” or “Plan my day”.",
          "أنا مخصص لإدارة مهامك وجدولك وجلسات التركيز ومواقيت الصلاة. جرّب «ما مهمتي القادمة؟» أو «رتب يومي».",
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
      ["finished", "delete", "remove", "postpone", "reschedule", "change"].find(
        (v) => v !== f && editDistance(f, v) === 1,
      );
    return verb && this.matchTasks(raw.slice(first.length)).length
      ? verb + raw.slice(first.length)
      : raw;
  }

  private understand(input: string): string {
    let t = input.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
    if (/^(add|new task) /i.test(t)) return t;
    let before = "";
    do {
      before = t;
      t = t
        .replace(
          /^(?:hey|hi|hello|ok|okay|so|um|uh|also|actually|please|pls|plz)[, ]+/i,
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
          /[, ]+(?:please|pls|plz|for me|thanks|thank you|right now)$/i,
          "",
        )
        .replace(/[.!?]+$/, "")
        .trim();
    } while (t && t !== before);
    for (const [from, to] of PHRASES) {
      const re = new RegExp(from.source, "i");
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
      if (/^(cancel|never mind|nevermind|forget it|stop)$/i.test(a)) {
        this.state.choice = null;
        this.say("bot", this.sayText("Okay, cancelled the selection.", "حسنًا، ألغيت الاختيار."));
        return true;
      }
      const pool = choice.ids
        .map((id) => this.findId(id))
        .filter((t): t is TaskItem => Boolean(t));
      const idx = [
        /^(1|first|the first( one)?|الاولي|الاول)$/,
        /^(2|second|the second( one)?|التانيه|التاني|الثانيه)$/,
        /^(3|third|the third( one)?|التالته|التالت|الثالثه)$/,
        /^(4|fourth)$/,
        /^(5|fifth)$/,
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
          "I still need you to choose one of the listed tasks (or say “cancel”).",
          "ما زلت أحتاج إلى اختيار مهمة من القائمة، أو اكتب «إلغاء»."
        ),
      );
      return true;
    }

    const parts = /^(add|new task|أضف|اضف|ضيف|سجل)\s/i.test(raw)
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
    if (/^(add|new task) /i.test(raw) && !/habit/i.test(raw)) {
      this.state.pending = null;
      this.botAddTask(raw);
      return true;
    }
    if (!this.state.pending && this.smart(raw)) return true;
    return this.handleCore(raw);
  }
}
