import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NazmliAssistantEngine,
  parseTaskInput,
  type AssistantChatMessage,
  type AssistantEngineDeps,
} from './assistantEngine';
import {
  AssistantRateLimitError,
  fetchAssistantAIStatus,
  interpretAssistantRequest,
  isSafePlannerCommand,
} from './assistantInterpreter';
import type { AppDataState, PrayerKey, PrayerSchedule, TaskCategory, TaskItem } from '../types/nazmli';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoDate(offsetDays = 0): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

const SAMPLE_PRAYERS: PrayerSchedule = {
  fajr: '05:00',
  sunrise: '06:25',
  dhuhr: '12:00',
  asr: '15:10',
  maghrib: '17:30',
  isha: '18:55',
  nextPrayer: {
    key: 'asr',
    label: 'Asr',
    labelAr: 'العصر',
    time: '15:10',
    minutesUntil: 45,
  },
};

function makeHarness(opts: { language?: 'en' | 'ar'; islamicMode?: boolean; tasks?: TaskItem[] } = {}) {
  const today = isoDate(0);
  const state: AppDataState = {
    preferences: {
      language: opts.language ?? 'en',
      islamicMode: opts.islamicMode ?? true,
      dailyFocusTarget: 120,
    } as AppDataState['preferences'],
    tasks: opts.tasks ? opts.tasks.map((t) => ({ ...t })) : [],
    habits: [
      {
        id: 'h-read',
        name: 'Reading',
        nameAr: 'القراءة',
        category: 'study',
        listId: 'general',
        targetPerWeek: 7,
        completedDates: [isoDate(-1)],
      },
    ],
    habitLists: [{ id: 'general', name: 'General' }],
    sessions: [
      {
        id: 's1',
        mode: 'focus',
        durationMin: 45,
        completedAt: `${today}T10:00:00.000Z`,
        date: today,
      },
    ],
    activityLog: [],
    workingHours: { start: '09:00', end: '18:00', days: [0, 1, 2, 3, 4] },
    tasbih: { count: 0, target: 33, totalLifetime: 0, phraseIndex: 0 },
    xp: 520,
    eveningReviewNote: '',
    notifications: [],
    prayedByDate: { [today]: ['fajr'] },
  };

  let selectedDate = today;
  const messages: AssistantChatMessage[] = [];
  let seq = 1;
  let focusStarted = false;
  let autoScheduleCalls = 0;

  const deps: AssistantEngineDeps = {
    getData: () => state,
    getPrayers: () => SAMPLE_PRAYERS,
    getSelectedDate: () => selectedDate,
    onSelectDate: (iso) => {
      selectedDate = iso;
    },
    restoreDataSnapshot: (snap) => {
      Object.assign(state, JSON.parse(JSON.stringify(snap)));
    },
    replaceTasks: (tasks) => {
      state.tasks = tasks.map((t) => ({ ...t }));
    },
    addTask: (task) => {
      const created: TaskItem = { ...task, id: `t-${seq++}`, completed: false };
      state.tasks = [created, ...state.tasks];
      return created;
    },
    updateTask: (id, patch) => {
      state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t));
    },
    toggleTask: (id) => {
      state.tasks = state.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? `${today}T12:00:00.000Z` : undefined,
            }
          : t,
      );
    },
    deleteTask: (id) => {
      state.tasks = state.tasks.filter((t) => t.id !== id);
    },
    addHabit: (name: string, nameAr: string, category: TaskCategory, targetPerWeek: number, listId: string, spiritual?: boolean) => {
      state.habits.push({
        id: `h-${seq++}`,
        name,
        nameAr,
        category,
        targetPerWeek,
        listId,
        completedDates: [],
        spiritual,
      });
    },
    toggleHabitDate: (habitId, dateISO) => {
      state.habits = state.habits.map((h) => {
        if (h.id !== habitId) return h;
        const has = h.completedDates.includes(dateISO);
        return {
          ...h,
          completedDates: has
            ? h.completedDates.filter((d) => d !== dateISO)
            : [...h.completedDates, dateISO],
        };
      });
    },
    togglePrayerLogged: (dateISO, key: PrayerKey) => {
      const list = state.prayedByDate[dateISO] ?? [];
      state.prayedByDate[dateISO] = list.includes(key)
        ? list.filter((k) => k !== key)
        : [...list, key];
    },
    autoScheduleDay: (dateISO) => {
      autoScheduleCalls++;
      const placed: Array<{ id: string; title: string; time: string }> = [];
      let cursor = 9 * 60;
      state.tasks = state.tasks.map((t) => {
        if (!t.completed && !t.failed && t.dueDate === dateISO && !t.startTime) {
          const time = `${pad2(Math.floor(cursor / 60))}:${pad2(cursor % 60)}`;
          placed.push({ id: t.id, title: t.title, time });
          cursor += (t.durationMin || 30) + 5;
          return { ...t, startTime: time };
        }
        return t;
      });
      return { placed, skipped: 0 };
    },
    startFocusSession: () => {
      focusStarted = true;
    },
    pauseFocusSession: () => {
      focusStarted = false;
    },
    goToFocusView: () => {},
    emitMessages: (batch) => {
      messages.push(...batch);
    },
  };

  const engine = new NazmliAssistantEngine(deps);
  const lastBot = () => [...messages].reverse().find((m) => m.who === 'bot');

  return {
    state,
    messages,
    engine,
    lastBot,
    getFocusStarted: () => focusStarted,
    getAutoScheduleCalls: () => autoScheduleCalls,
  };
}

test('parseTaskInput fixes Arabic مهمة false-positive priority and parses rich durations', () => {
  const p = parseTaskInput('أضف مهمة مراجعة التقرير ساعة ونص بكرة', isoDate(0), SAMPLE_PRAYERS);
  assert.notEqual(p.priority, 'high');
  assert.equal(p.minutes, 90);
  assert.equal(p.deadline, isoDate(1));
  assert.match(p.title, /مراجعة التقرير/);

  const q = parseTaskInput('أضف قراءة فصل ربع ساعة بعد الفجر', isoDate(0), SAMPLE_PRAYERS);
  assert.equal(q.minutes, 15);
  assert.equal(q.at, '05:20');

  const urgent = parseTaskInput('add submit invoice p1 daily', isoDate(0));
  assert.equal(urgent.priority, 'high');
  assert.equal(urgent.repeat, 'daily');

  const low = parseTaskInput('أضف ترتيب المكتب مش مستعجل', isoDate(0));
  assert.equal(low.priority, 'low');
});

test('parseTaskInput handles time ranges, bare hours, and prayer-relative times', () => {
  const range = parseTaskInput('add deep work 5pm-7pm tomorrow', isoDate(0));
  assert.equal(range.at, '17:00');
  assert.equal(range.minutes, 120);
  assert.equal(range.on, isoDate(1));

  const bare = parseTaskInput('add dentist appointment at 3', isoDate(0));
  assert.equal(bare.at, '15:00');

  const maghrib = parseTaskInput('add family dinner after maghrib', isoDate(0), SAMPLE_PRAYERS);
  assert.equal(maghrib.at, '17:50');

  const arRange = parseTaskInput('أضف مذاكرة من 3 ل 5', isoDate(0));
  assert.equal(arRange.at, '15:00');
  assert.equal(arRange.minutes, 120);
});

test('botAddTask keeps compound titles intact instead of naively splitting bare and', () => {
  const h = makeHarness();
  h.engine.submit('add buy salt and pepper tomorrow');
  assert.equal(h.state.tasks.length, 1);
  assert.equal(h.state.tasks[0].title, 'buy salt and pepper');

  h.engine.submit('add call mom and buy milk');
  assert.equal(h.state.tasks.length, 3);
});

test('prayer keyword does not hijack task completion, delete, or move commands', () => {
  const today = isoDate(0);
  const h = makeHarness({
    tasks: [
      {
        id: 't-fajr',
        title: 'Fajr azkar reading',
        dueDate: today,
        durationMin: 15,
        priority: 'medium',
        category: 'spiritual',
        completed: false,
      },
    ],
  });
  h.engine.submit('finished fajr azkar reading');
  assert.equal(h.state.tasks[0].completed, true);
  assert.match(h.lastBot()?.message || '', /done/i);
});

test('prayer logging, all prayers, specific prayer time, and islamicMode off', () => {
  const h = makeHarness({ islamicMode: true });
  h.engine.submit('I prayed Dhuhr');
  assert.ok(h.state.prayedByDate[isoDate(0)].includes('dhuhr'));
  assert.match(h.lastBot()?.message || '', /2\/5/);

  h.engine.submit('all prayers');
  assert.match(h.lastBot()?.message || '', /Fajr/);
  assert.match(h.lastBot()?.message || '', /Maghrib/);

  h.engine.submit('when is Asr?');
  assert.match(h.lastBot()?.message || '', /15:10/);

  const off = makeHarness({ islamicMode: false });
  assert.doesNotMatch(off.engine.getGreeting().message, /prayer/i);
  off.engine.submit('all prayers');
  assert.match(off.lastBot()?.message || '', /turned off/i);
});

test('habits list, checkoff, streak, and Arabic response work', () => {
  const h = makeHarness({ language: 'ar' });
  h.engine.submit('عاداتي');
  assert.match(h.lastBot()?.message || '', /القراءة/);
  assert.match(h.lastBot()?.message || '', /1/);

  h.engine.submit('عملت عادة القراءة');
  assert.ok(h.state.habits[0].completedDates.includes(isoDate(0)));
  assert.match(h.lastBot()?.message || '', /2/);
});

test('delete confirmation attaches clickable Confirm/Cancel actions and supports undo', () => {
  const h = makeHarness({
    tasks: [
      {
        id: 't-bio',
        title: 'Study biology',
        dueDate: isoDate(0),
        durationMin: 60,
        priority: 'high',
        category: 'study',
        completed: false,
      },
    ],
  });
  h.engine.submit('delete biology');
  assert.equal(h.state.tasks.length, 1);
  assert.ok(h.lastBot()?.actions?.some((a) => a.command === 'yes'));
  assert.ok(h.lastBot()?.actions?.some((a) => a.command === 'no'));

  h.engine.submit('yes');
  assert.equal(h.state.tasks.length, 0);

  h.engine.triggerUndo();
  assert.equal(h.state.tasks.length, 1);
});

test('filtered queries, progress stats, shift, unschedule, reopen, and auto-schedule', () => {
  const today = isoDate(0);
  const h = makeHarness({
    tasks: [
      {
        id: 't-late',
        title: 'Pay rent',
        dueDate: isoDate(-2),
        durationMin: 15,
        priority: 'high',
        category: 'personal',
        completed: false,
      },
      {
        id: 't-study',
        title: 'Physics chapter 3',
        dueDate: today,
        startTime: '10:00',
        durationMin: 45,
        priority: 'medium',
        category: 'study',
        completed: false,
      },
      {
        id: 't-flex',
        title: 'Draft slides',
        dueDate: today,
        durationMin: 30,
        priority: 'low',
        category: 'work',
        completed: false,
      },
    ],
  });

  h.engine.submit('show overdue tasks');
  assert.match(h.lastBot()?.message || '', /Pay rent/);

  h.engine.submit('show study tasks');
  assert.match(h.lastBot()?.message || '', /Physics chapter 3/);
  assert.doesNotMatch(h.lastBot()?.message || '', /Pay rent/);

  h.engine.submit('shift physics later 30 minutes');
  assert.equal(h.state.tasks.find((t) => t.id === 't-study')?.startTime, '10:30');

  h.engine.submit('unschedule physics');
  assert.equal(h.state.tasks.find((t) => t.id === 't-study')?.startTime, undefined);

  h.engine.submit('auto-schedule today');
  assert.equal(h.getAutoScheduleCalls(), 1);
  assert.ok(h.state.tasks.find((t) => t.id === 't-flex')?.startTime);

  h.engine.submit('my progress');
  assert.match(h.lastBot()?.message || '', /Level 3/);
  assert.match(h.lastBot()?.message || '', /45m/);
});

test('isSafePlannerCommand accepts new EN and AR canonical commands and rejects unsafe ones', () => {
  assert.equal(isSafePlannerCommand('auto-schedule today'), true);
  assert.equal(isSafePlannerCommand('I prayed Dhuhr; show my habits'), true);
  assert.equal(isSafePlannerCommand('note: buy coffee'), true);
  assert.equal(isSafePlannerCommand('show overdue tasks'), true);
  assert.equal(isSafePlannerCommand('مواقيت الصلاة'), true);
  assert.equal(isSafePlannerCommand('execute shell rm -rf /'), false);
});

test('Arabic commands work cleanly without ASCII word-boundary bugs', () => {
  const today = isoDate(0);
  const h = makeHarness({
    language: 'ar',
    islamicMode: true,
    tasks: [
      {
        id: 't-ar-fajr',
        title: 'أذكار الفجر',
        dueDate: today,
        durationMin: 15,
        priority: 'medium',
        category: 'spiritual',
        completed: false,
      },
    ],
  });

  h.engine.submit('صليت العصر');
  assert.ok(h.state.prayedByDate[today].includes('asr'));

  h.engine.submit('خلصت أذكار الفجر');
  assert.equal(h.state.tasks[0].completed, true);
  assert.match(h.lastBot()?.message || '', /إتمام/);

  h.engine.submit('أضف مهمة مراجعة الرياضيات غداً');
  assert.equal(h.state.tasks.length, 2);
});

test('isObviousRequest returns true for unmistakable EN/AR requests without mutating state', () => {
  const today = isoDate(0);
  const h = makeHarness({
    tasks: [
      {
        id: 't-bio',
        title: 'Study biology',
        dueDate: today,
        durationMin: 60,
        priority: 'medium',
        category: 'study',
        completed: false,
      },
    ],
  });

  // Quick chips, utilities, queries, prayers, habits, notes
  const obviousCases = [
    'Plan my day',
    'رتب يومي',
    "What's next?",
    'show my tasks',
    'show overdue tasks',
    'my progress',
    'all prayers',
    'when is Asr?',
    'I prayed Dhuhr',
    'صليت العصر',
    'done habit Reading',
    'note: ask advisor about outline',
    'add study physics tomorrow 5pm 90m',
    'أضف مذاكرة فيزياء بكرة الساعة 5',
    'finished biology',
    'delete biology',
    'move biology to tomorrow',
    'make biology high priority',
    'auto-schedule today',
    'help',
    'undo',
  ];

  for (const cmd of obviousCases) {
    assert.equal(h.engine.isObviousRequest(cmd), true, `Expected obvious: ${cmd}`);
  }

  // Zero side-effects from classification
  assert.equal(h.state.tasks.length, 1);
  assert.equal(h.state.tasks[0].completed, false);
  assert.equal(h.state.tasks[0].priority, 'medium');
  assert.equal(h.state.prayedByDate[today].includes('dhuhr'), false);
  assert.equal(h.messages.length, 0);

  // Pending confirmation replies are also handled locally
  h.engine.submit('delete biology');
  assert.equal(h.engine.isObviousRequest('yes'), true);
  assert.equal(h.engine.isObviousRequest('نعم'), true);
  assert.equal(h.engine.isObviousRequest('no'), true);
  h.engine.submit('no');

  // Conversational, ambiguous, or fuzzy requests still route to AI when available
  const ambiguousCases = [
    'could you figure out when to squeeze in my biology review maybe before Friday if I have time?',
    'finished that chemistry essay from last semester',
    'push biology back until my advisor replies',
    'i need to somehow reorganize all my heavy work into next week when energy is better',
    'delete the dentist appointment',
    'I want to learn quantum physics, where should I start?',
    'I need to know how derivatives work',
    'explain photosynthesis in two sentences',
    'عايز أفهم درس الفيزياء',
    'ايه عاصمة اليابان؟',
  ];

  for (const prompt of ambiguousCases) {
    assert.equal(h.engine.isObviousRequest(prompt), false, `Expected AI routing: ${prompt}`);
  }
});

test('assistantInterpreter safely disables AI on static HTML hosts and rejects non-JSON responses', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response('<!doctype html><html><body>SPA</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })) as typeof fetch;

    const configured = await fetchAssistantAIStatus();
    assert.equal(configured, false);

    await assert.rejects(
      interpretAssistantRequest('move physics to later this week'),
      /unavailable/i,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('submitAIResponse executes planner commands and renders intelligent coaching replies with action chips', () => {
  const h = makeHarness();

  // Conversational coaching reply without direct mutations
  h.engine.submitAIResponse('How should I prepare for tomorrow exam?', {
    commands: [],
    reply: 'Start with two focused 45m blocks covering key chapters, then review practice questions.',
    suggestedActions: [
      { label: 'Add 45m review block', command: 'add exam chapter review tomorrow 45m' },
    ],
  });
  assert.match(h.lastBot()?.message || '', /two focused 45m blocks/i);
  assert.equal(h.lastBot()?.actions?.[0]?.command, 'add exam chapter review tomorrow 45m');
  assert.equal(h.state.tasks.length, 0);

  // Command execution + optional brief reply
  h.engine.submitAIResponse('Add chemistry prep for tomorrow at 4pm', {
    commands: ['add chemistry prep tomorrow 4pm'],
    reply: '',
  });
  assert.equal(h.state.tasks.length, 1);
  assert.equal(h.state.tasks[0].title, 'chemistry prep');
  assert.equal(h.state.tasks[0].startTime, '16:00');
});

test('interpretAssistantRequest throws AssistantRateLimitError on 429 and submitNotice records clean notice', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/assistant/status')) {
        return new Response(JSON.stringify({ configured: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({ error: 'Too many AI requests.', retryAfterSec: 42 }),
        {
          status: 429,
          headers: {
            'content-type': 'application/json',
            'retry-after': '42',
          },
        },
      );
    }) as typeof fetch;

    await fetchAssistantAIStatus();
    await assert.rejects(
      interpretAssistantRequest('help me plan tomorrow'),
      (err: unknown) => err instanceof AssistantRateLimitError && err.retryAfterSec === 42,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  const h = makeHarness();
  h.engine.submitNotice('help me plan', 'Please wait 42s before trying again.');
  assert.equal(h.state.tasks.length, 0);
  assert.equal(h.lastBot()?.message, 'Please wait 42s before trying again.');
});



