/* Nazmli Local Assistant Engine
 * Offline, deterministic assistant layer. No API, telemetry, or external requests.
 * Uses the planner's existing data model and scheduling functions.
 */
(() => {
  "use strict";

  const STORE = "nazmli_assistant_local_v2";
  const CHAT_STORE = "nazmli_assistant_chat_v2";
  const state = {
    lastTaskId: null,
    lastIntent: "",
    pending: null,
    undo: null,
    turn: 0,
    aliases: {},
    history: [],
    choice: null,
    forced: null,
    line: ""
  };

  const isAr = () => data.lang === "ar" || (typeof T !== "undefined" && typeof TEXT !== "undefined" && T === TEXT.ar);
  const sayText = (en, ar) => isAr() ? ar : en;
  const clean = s => String(s || "").toLowerCase()
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const STOP = new Set((
    "the a an my me to as is it on at for of and task tasks that this please i mark set make done finished finish completed delete remove cancel move change reschedule postpone start begin focus pomodoro timer habit habits did it that one this one tomorrow today please can you could you " +
    "مهمه مهمتي المهمه من الي علي في الى انا ممكن خلصت انتهيت انجزت احذف امسح الغي انقل غير خلي ابدا بومودورو تركيز ركز عاده عادتي عملت دي ده هذه هذا ليها لها عليه عليها بكرة بكره غدا اليوم" ).split(/\s+/));
  const words = s => clean(s).split(/\s+/).filter(w => w.length > 1 && !STOP.has(w));
  const todayKey = () => dateKey(new Date());
  const dateFromKey = key => new Date(key + "T12:00:00");
  const fmtDate = key => dateFromKey(key).toLocaleDateString(isAr() ? "ar-EG" : undefined, { weekday: "long", day: "numeric", month: "short" });
  const fmtMinutes = n => n >= 60 ? `${Math.floor(n / 60)}${n % 60 ? `h ${n % 60}m` : "h"}` : `${n}m`;
  const openTasks = () => data.tasks.filter(t => !t.done);
  const doneTasks = () => data.tasks.filter(t => t.done);
  const findId = id => data.tasks.find(t => String(t.id) === String(id));

  function persistState() {
    try { localStorage.setItem(STORE, JSON.stringify({ lastTaskId: state.lastTaskId, lastIntent: state.lastIntent, aliases: state.aliases })); } catch (_) {}
  }
  try { Object.assign(state, JSON.parse(localStorage.getItem(STORE) || "{}")); } catch (_) {}

  function snapshot() {
    try { state.history.push(JSON.stringify(data)); if (state.history.length > 10) state.history.shift(); } catch (_) {}
  }
  function commit() { update(); persistState(); }
  function undoLast() {
    if (!state.history.length) return say("bot", sayText("There is nothing to undo in this session.", "لا يوجد إجراء يمكن التراجع عنه الآن."));
    const previous = JSON.parse(state.history.pop());
    for (const key of Object.keys(data)) delete data[key];
    Object.assign(data, previous);
    commit();
    say("bot", sayText("Undone. Your previous planner data has been restored.", "تم التراجع. أعدت بيانات التخطيط إلى حالتها السابقة."));
  }

  // Better task matching: exact phrase, token coverage, then edit-distance similarity.
  function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 3) return Math.max(a.length, b.length);
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) row[j] = Math.min(row[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row;
    }
    return prev[b.length];
  }
  function matchTasks(text, pool = data.tasks) {
    let q = clean(text);
    for (const [nick, full] of Object.entries(state.aliases || {})) q = ` ${q} `.split(` ${nick} `).join(` ${full} `).trim();
    const qw = words(q);
    if (!q) return [];
    const scored = pool.map(task => {
      const name = clean(task.name), nw = words(task.name);
      if (!name) return { task, score: 0 };
      if (q.includes(name)) return { task, score: 100 + name.length };
      let hits = 0;
      for (const n of nw) {
        if (qw.some(w => w === n || (Math.min(w.length, n.length) >= 4 && (w.startsWith(n) || n.startsWith(w))))) hits++;
        else if (qw.some(w => Math.min(w.length, n.length) >= 5 && editDistance(w, n) <= 1)) hits += 0.7;
      }
      const coverage = nw.length ? hits / nw.length : 0;
      const precision = qw.length ? Math.min(1, hits / qw.length) : 0;
      return { task, score: coverage * 55 + precision * 25 + (name.startsWith(q) ? 15 : 0) };
    }).filter(x => x.score >= 28).sort((a, b) => b.score - a.score);
    if (!scored.length) return [];
    // "math" with two math tasks: ask instead of guessing.
    const same = scored.filter(x => qw.length && qw.every(w => words(x.task.name).includes(w)));
    if (scored[0].score < 100 && same.length > 1) return same.map(x => x.task);
    if (scored.length > 1 && scored[0].score - scored[1].score < 7) return scored.filter(x => scored[0].score - x.score < 7).map(x => x.task);
    return [scored[0].task];
  }
  function chooseTask(text, pool = data.tasks) {
    if (state.forced) return state.forced;
    const matches = matchTasks(text, pool);
    if (matches.length === 1) { state.lastTaskId = matches[0].id; persistState(); return matches[0]; }
    if (matches.length > 1) {
      state.choice = { ids: matches.slice(0, 5).map(t => t.id), line: state.line };
      say("bot", sayText("I found a few possible matches: " + matches.slice(0, 5).map(t => `“${t.name}”`).join(", ") + ". Which one?", "وجدت أكثر من مهمة محتملة: " + matches.slice(0, 5).map(t => `«${t.name}»`).join("، ") + ". تقصد أي واحدة؟"));
      return null;
    }
    say("bot", sayText("I couldn't match that to a task. Try using a few words from its exact name.", "لم أتعرف على المهمة. جرّب كتابة كلمتين أو ثلاث من اسمها."));
    return null;
  }
  function referencedTask(text) {
    const pronoun = /\b(?:it|that|this|that one|the task|its|them)\b|(?:^|\s)(?:دي|ده|المهمه|المهمة|هي|هو|عليها|عليه)(?:\s|$)/i.test(clean(text));
    if (pronoun && state.lastTaskId && !state.forced && !matchTasks(text).length) {
      const t = findId(state.lastTaskId);
      if (t) return t;
    }
    return chooseTask(text);
  }
  function askConfirm(message, action) {
    state.pending = { action };
    say("bot", message + "\n" + sayText("Reply yes to confirm or no to cancel.", "اكتب نعم للتأكيد أو لا للإلغاء."));
  }
  function handleConfirmation(x) {
    if (!state.pending) return false;
    if (/^(yes|yeah|yep|confirm|do it|نعم|ايوه|اه|تمام|اكد)$/i.test(x.trim())) {
      const action = state.pending.action; state.pending = null; action(); return true;
    }
    if (/^(no|nope|cancel|لا|الغاء|خلاص)$/i.test(x.trim())) {
      state.pending = null; say("bot", sayText("Cancelled. Nothing was changed.", "تم الإلغاء. لم أغيّر أي شيء.")); return true;
    }
    state.pending = null;
    return false;
  }

  function scheduleBlocks(key) {
    const plan = buildSchedule() || [];
    const day = plan.find(d => dateKey(d.date) === key);
    return day ? day.blocks.slice().sort((a, b) => a.from - b.from) : [];
  }
  function listTasks(pool, heading) {
    if (!pool.length) return say("bot", heading + "\n" + sayText("Nothing here.", "لا توجد مهام هنا."));
    const lines = pool.slice(0, 30).map((t, i) => `${i + 1}. ${t.name} · ${fmtMinutes(t.minutes || 60)}${t.priority === 3 ? " · !" : ""}${t.deadline ? " · " + sayText("due ", "الموعد ") + fmtDate(t.deadline) : ""}`);
    say("bot", heading + "\n" + lines.join("\n") + (pool.length > 30 ? `\n… ${pool.length - 30} more` : ""));
  }
  function taskSummary() {
    const open = openTasks(), done = doneTasks();
    const totalMinutes = open.reduce((n, t) => n + (Number(t.minutes) || 0), 0);
    const urgent = open.filter(t => t.priority === 3).length;
    const overdue = open.filter(t => t.deadline && t.deadline < todayKey()).length;
    const dueToday = open.filter(t => t.deadline === todayKey()).length;
    say("bot", sayText(
      `You have ${open.length} open task${open.length === 1 ? "" : "s"} and ${done.length} completed. That's ${fmtMinutes(totalMinutes)} of remaining work. ${urgent} high-priority, ${dueToday} due today, ${overdue} overdue.`,
      `لديك ${open.length} مهمة مفتوحة و${done.length} مكتملة. المتبقي نحو ${fmtMinutes(totalMinutes)} من العمل. منها ${urgent} عالية الأولوية، و${dueToday} موعدها اليوم، و${overdue} متأخرة.`));
  }
  function nextTask() {
    const now = new Date(), key = todayKey(), nowMin = now.getHours() * 60 + now.getMinutes();
    const plan = buildSchedule() || [];
    const blocks = plan.flatMap(d => d.blocks.map(b => ({ ...b, key: dateKey(d.date) })))
      .filter(b => b.key > key || (b.key === key && b.to > nowMin))
      .sort((a, b) => a.key.localeCompare(b.key) || a.from - b.from);
    if (!blocks.length) return say("bot", sayText("I couldn't find a scheduled next task. Add tasks or check your available hours.", "لم أجد مهمة قادمة في الجدول. أضف مهام أو راجع ساعاتك المتاحة."));
    const b = blocks[0]; state.lastTaskId = b.task.id; persistState();
    say("bot", sayText(`Your next task is “${b.task.name}” on ${fmtDate(b.key)} at ${toTime(b.from)} (${fmtMinutes(b.to - b.from)}).`, `مهمتك القادمة «${b.task.name}» ${fmtDate(b.key)} الساعة ${toTime(b.from)} (${fmtMinutes(b.to - b.from)}).`));
  }
  function insights() {
    const open = openTasks(), overdue = open.filter(t => t.deadline && t.deadline < todayKey());
    const today = scheduleBlocks(todayKey());
    const collisions = today.filter(b => b.overlap);
    const total = open.reduce((n, t) => n + (Number(t.minutes) || 0), 0);
    const lines = [];
    if (overdue.length) lines.push(sayText(`${overdue.length} overdue task(s): ${overdue.map(t => t.name).join(", ")}.`, `لديك ${overdue.length} مهمة متأخرة: ${overdue.map(t => t.name).join("، ")}.`));
    if (collisions.length) lines.push(sayText(`${collisions.length} fixed-time task(s) overlap today.`, `هناك ${collisions.length} مهام ذات مواعيد ثابتة متعارضة اليوم.`));
    if (total > 8 * 60) lines.push(sayText(`Your open workload is ${fmtMinutes(total)}. Consider splitting large tasks or moving low-priority work.`, `إجمالي العمل المفتوح ${fmtMinutes(total)}. فكّر في تقسيم المهام الكبيرة أو تأجيل الأقل أولوية.`));
    if (!lines.length) lines.push(sayText("No obvious scheduling problems found. Keep your plan realistic and leave room for unexpected work.", "لم أجد مشكلة واضحة في الجدول. حافظ على واقعية الخطة واترك وقتًا للطوارئ."));
    const high = open.filter(t => t.priority === 3).sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
    if (high.length) lines.push(sayText("A good place to start: " + high[0].name + ".", "اقتراح للبدء: " + high[0].name + "."));
    say("bot", lines.join("\n"));
  }
  function showDay(key) {
    const blocks = scheduleBlocks(key);
    if (!blocks.length) return say("bot", sayText(`${fmtDate(key)} has no scheduled tasks.`, `لا توجد مهام مجدولة في ${fmtDate(key)}.`));
    say("bot", fmtDate(key) + "\n" + blocks.map(b => `• ${toTime(b.from)}–${toTime(b.to)}  ${b.task.name}`).join("\n"));
    if (blocks[0]) { state.lastTaskId = blocks[0].task.id; persistState(); }
  }
  function parseTargetDate(text) {
    const p = parseTask(text, true);
    if (p && (p.on || p.deadline)) return p.on || p.deadline;
    const n = clean(text), has = list => new RegExp(`(?:^| )(?:${list})(?= |$)`).test(n), base = new Date(); base.setHours(12, 0, 0, 0);
    if (has("day after tomorrow|بعد بكره|بعد غد")) base.setDate(base.getDate() + 2);
    else if (has("tomorrow|tmrw|بكره|غدا|غد")) base.setDate(base.getDate() + 1);
    else if (has("today|tonight|اليوم|النهارده")) return todayKey();
    else return "";
    return dateKey(base);
  }
  function moveTask(text) {
    const t = referencedTask(text); if (!t) return true;
    const parsed = parseTask(text, true), date = parseTargetDate(text);
    const hasTime = !!(parsed && parsed.got && parsed.got.at);
    if (!date && !hasTime && !/(postpone|delay|اجل|أجل|بكره|غدا|tomorrow)/i.test(text)) {
      say("bot", sayText(`Where should I move “${t.name}”? For example: “move it to tomorrow” or “move it to 6pm tomorrow”.`, `إلى متى أنقل «${t.name}»؟ مثال: «انقلها لبكرة» أو «انقلها الساعة 6 مساءً بكرة».`));
      return true;
    }
    snapshot();
    if (hasTime) { t.at = parsed.at; t.on = date || todayKey(); delete t.deadline; delete t.pin; }
    else if (date) { if (t.at) t.on = date; else t.deadline = date; delete t.pin; }
    else { const d = new Date(); d.setDate(d.getDate() + 1); const tomorrow = dateKey(d); if (t.at) t.on = tomorrow; else t.deadline = tomorrow; delete t.pin; }
    commit(); state.lastTaskId = t.id;
    say("bot", sayText(`Moved “${t.name}”.`, `تم نقل «${t.name}».`) + (date ? " " + fmtDate(date) : ""));
    return true;
  }
  function changeTask(text) {
    const t = referencedTask(text); if (!t) return true;
    const p = parseTask(text, true), g = p && p.got || {};
    const has = list => new RegExp(`(?:^| )(?:${list})(?= |$)`).test(clean(text));
    const low = has("low|minor|منخفض|منخفضه|مش مهم|مش مهمه");
    const high = !low && has("high|urgent|important|عاجل|عاجله|مهم|عالي|عاليه");
    const medium = has("medium|normal|متوسط|متوسطه|عادي|عاديه");
    let changed = false; snapshot();
    if (g.minutes) { t.minutes = p.minutes; changed = true; }
    if (g.priority || high || low || medium) { t.priority = high ? 3 : low ? 1 : 2; changed = true; }
    const date = parseTargetDate(text);
    if (date) { if (t.at) t.on = date; else t.deadline = date; delete t.pin; changed = true; }
    if (!changed) { state.history.pop(); say("bot", sayText(`What should I change about “${t.name}”? Try “make it 90 minutes”, “set it high priority”, or “move it to Friday”.`, `ماذا تريد أن أغيّر في «${t.name}»؟ جرّب «اجعلها 90 دقيقة» أو «أولوية عالية» أو «انقلها للجمعة».`)); return true; }
    commit(); say("bot", sayText(`Updated “${t.name}”.`, `تم تحديث «${t.name}».`)); return true;
  }
  function addHabit(text) {
    const m = text.match(/(?:add|create|new|أضف|اضف|ضيف|انشئ|إنشاء)\s+(?:a\s+)?(?:new\s+)?(?:habit|عادة)\s*:?[\s-]*(.+)$/iu) || text.match(/(?:عادة|habit)\s+(.+)$/iu);
    if (!m || !m[1].trim()) return false;
    const name = m[1].trim().replace(/[.؟?]+$/, "");
    if (!data.habitLists.length) data.habitLists.push({ id: "default", name: "" });
    data.habits.push({ id: newId(), name, list: data.habitLists[0].id, days: {} });
    save(); renderHabits(); say("bot", sayText(`Added the habit “${name}”.`, `تمت إضافة العادة «${name}».`)); return true;
  }

  function handleCore(text) {
    const raw = text.trim(), x = clean(raw);
    if (!raw) return true;
    state.turn++;
    if (handleConfirmation(x)) return true;

    if (/^(undo|undo that|تراجع|الغاء اخر حاجه|الغاء اخر شيء)$/i.test(x)) { undoLast(); return true; }
    if (/^(help|commands|what can you do|مساعدة|ساعدني|الاوامر|اوامر)$/i.test(x)) {
      say("bot", sayText(
        "I work offline and can manage your planner. Try:\n• “Add study biology 90 minutes tomorrow”\n• “I finished biology”\n• “Delete biology” (I'll ask first)\n• “Move it to Friday at 5pm”\n• “Make it high priority”\n• “What's my next task?”\n• “Show my tasks” / “What's due today?”\n• “How much work do I have left?”\n• “Check my schedule”\n• “Start a focus session”\n• “What should I do now?” / “I have 30 minutes”\\n• “Plan my day” / “Will I miss anything?”\\n• “Something else” / “Why?”\n• “What's due this week?”\n• “Rename biology to genetics”\n• “When is biology?”\\n• “Split biology into 3”\\n• “Move all overdue to tomorrow”\\n• “When I say bio I mean biology”\\n• “Undo”",
        "أعمل دون إنترنت وأستطيع إدارة مخططك. جرّب:\n• «أضف مذاكرة أحياء 90 دقيقة بكرة»\n• «خلصت الأحياء»\n• «احذف الأحياء» (سأطلب التأكيد)\n• «انقلها للجمعة الساعة 5»\n• «اجعلها أولوية عالية»\n• «ما مهمتي القادمة؟»\n• «اعرض مهامي» / «إيه المطلوب النهارده؟»\n• «فاضل عليّ شغل قد إيه؟»\n• «راجع جدولي»\n• «ابدأ جلسة تركيز»\n• «أعمل إيه دلوقتي؟» / «عندي 30 دقيقة»\\n• «رتب يومي» / «هلحق؟»\n• «حاجة تانية» / «ليه؟» / «الأسبوع ده»\\n• «قسم الأحياء على 3»\\n• «لما أقول bio قصدي الأحياء»\\n• «تراجع»")); return true;
    }
    if (/^(hi|hello|hey|مرحبا|اهلا|السلام عليكم|ازيك|إزيك|صباح الخير|مساء الخير)$/i.test(x)) {
      say("bot", sayText("Hey. I can check your workload, plan your day, and make changes to your tasks. What are we sorting out?", "أهلًا. أقدر أراجع ضغط المهام، وأرتب يومك، وأعدّل مهامك. نبدأ بإيه؟")); return true;
    }
    if (/^(thanks|thank you|شكرا|متشكر|تسلم)$/i.test(x)) { say("bot", sayText("You're welcome.", "العفو.")); return true; }

    // Questions and summaries — these must never be mistaken for new tasks.
    if (/(how many|workload|how much.*(left|work)|remaining tasks|task summary|ملخص|فاضل|متبقي|عدد المهام|قد ايه.*(شغل|مهام)|كام مهمه)/i.test(raw)) { taskSummary(); return true; }
    if (/(what.*(next|should i do)|next task|up next|مهمتي القادمه|المهمة القادمة|اعمل ايه دلوقتي|أعمل ايه دلوقتي|ابدأ بإيه|ابدا بايه)/i.test(raw)) { nextTask(); return true; }
    if (/(check.*(schedule|plan)|review.*(schedule|plan)|overload|behind|too much|مشاكل.*(جدول|مهام)|راجع.*(جدول|خطة)|مضغوط|متأخر|الجدول.*(تمام|كويس))/i.test(raw)) { insights(); return true; }
    if (/(show|list|view|display|اعرض|وريني|اظهر|قائمة).*(tasks|مهام)/i.test(raw)) {
      const finished = /(done|finished|completed|منتهيه|منجزة|مكتملة)/i.test(raw);
      listTasks(finished ? doneTasks() : openTasks(), sayText(finished ? "Completed tasks:" : "Open tasks:", finished ? "المهام المكتملة:" : "المهام المفتوحة:")); return true;
    }
    if (/(what.*(due|deadline)|due today|المطلوب.*اليوم|مواعيد.*اليوم|ايه.*عليا.*اليوم)/i.test(raw)) {
      const due = openTasks().filter(t => t.deadline && t.deadline <= todayKey());
      listTasks(due, sayText("Due today or overdue:", "المهام المستحقة اليوم أو المتأخرة:")); return true;
    }
    if (/(today|tomorrow|tonight|بكره|بكرة|غدا|اليوم).*(plan|schedule|agenda|جدول|خطة)|(?:plan|schedule|agenda|جدول|خطة).*(today|tomorrow|tonight|بكره|بكرة|غدا|اليوم)/i.test(raw)) {
      const key = parseTargetDate(raw) || todayKey(); showDay(key); return true;
    }
    if (/(^|\b)(undo|تراجع)(\b|$)/i.test(raw)) { undoLast(); return true; }

    if (/(add|create|new).*(habit)|(?:أضف|اضف|ضيف|انشئ).*عادة/i.test(raw) && addHabit(raw)) return true;

    if (/^(add|new task|أضف|اضف|ضيف|سجل)(?=\s|$)/i.test(raw)) { botAddTask(raw); return true; }
    // Mark complete.
    if (/(i finished|finished|complete|completed|mark.*done|خلصت|انتهيت|أنهيت|انجزت|أنجزت|تمت|خلصنا)/i.test(raw)) {
      const t = referencedTask(raw); if (!t) return true;
      if (t.done) return say("bot", sayText(`“${t.name}” is already completed.`, `«${t.name}» مكتملة بالفعل.`)), true;
      snapshot(); t.done = true; delete t.failed; playAchievement(); commit();
      say("bot", sayText(`Marked “${t.name}” as completed. Nice — one less thing hanging over you.`, `تم تسجيل «${t.name}» كمهمة مكتملة. مهمة أقل تشغل بالك.`)); return true;
    }
    // Delete is deliberately confirmed to prevent accidental data loss.
    if (/^(delete|remove|cancel|احذف|امسح|الغ|الغي|شيل)/i.test(raw)) {
      const t = referencedTask(raw); if (!t) return true;
      askConfirm(sayText(`Delete “${t.name}”?`, `هل أحذف «${t.name}»؟`), () => { snapshot(); data.tasks = data.tasks.filter(v => v.id !== t.id); commit(); state.lastTaskId = null; say("bot", sayText(`Deleted “${t.name}”.`, `تم حذف «${t.name}».`)); }); return true;
    }
    // Contextual follow-ups: 
    // Contextual follow-ups: the last-mentioned task can be referred to as "it" or "that".
    if (/^(move|reschedule|postpone|delay|انقل|اجل|أجل|أخر|اخر)/i.test(raw)) return moveTask(raw);
    if (/^(change|update|make|set|increase|reduce|خلي|اجعل|عدل|عدّل|غير|غيّر)/i.test(raw)) { if (/(^| )(it|that|this|دي|ده)( |$)/.test(x) || matchTasks(raw).length) return changeTask(raw); }
    if (/^(start|begin|ابدأ|ابدا|شغل)(?=\s).*(pomodoro|timer|focus|تركيز|مؤقت|بومودورو)|^(start|begin|ابدأ|ابدا|شغل)\s+(focus|timer|pomodoro|جلسة تركيز)/i.test(raw)) {
      if (pomo.mode !== "focus") pomoSetMode("focus");
      if (!pomo.running) $("pomoStart").click();
      showView("pomodoro"); say("bot", sayText("Focus session started.", "بدأت جلسة التركيز.")); return true;
    }
    if (/^(pause|stop|وقف|اوقف|أوقف)(?=\s).*(timer|pomodoro|مؤقت|بومودورو)/i.test(raw)) {
      if (pomo.running) $("pomoStart").click();
      say("bot", sayText("Timer paused.", "تم إيقاف المؤقت مؤقتًا.")); return true;
    }
    if (/^(it|that|this|دي|ده|المهمه|المهمة)\b/i.test(raw) && state.lastTaskId) {
      const t = findId(state.lastTaskId);
      if (t && /(high|urgent|important|عاجل|مهم|عالي)/i.test(raw)) {
        snapshot(); t.priority = 3; commit();
        say("bot", sayText(`Set “${t.name}” to high priority.`, `تم جعل «${t.name}» عالية الأولوية.`)); return true;
      }
    }

    // Explicit add commands always create tasks. Other descriptions use the existing parser.
    if (/^(add|new task|schedule|أضف|اضف|ضيف|سجل)\b/i.test(raw)) { botAddTask(raw); return true; }
    if (/[?؟]/.test(raw) || /^(what|when|where|why|how|who|can you|could you|do you|is there|هل|متى|فين|ليه|لماذا|كيف|ما|ماذا|هو|هي)/i.test(raw)) {
      say("bot", sayText(
        "I can't answer general-knowledge questions without an AI model, but I can answer questions about your tasks and schedule. Try “what's my next task?” or “check my schedule”.",
        "لا أستطيع الإجابة عن الأسئلة العامة دون نموذج ذكاء اصطناعي، لكن أستطيع الإجابة عن أسئلة مهامك وجدولك. جرّب «ما مهمتي القادمة؟» أو «راجع جدولي»."));
      return true;
    }
    return false;
  }

  // ---------- Smarter layer: judgment, memory, multi-step requests ----------
  const reply = (en, ar) => { say("bot", sayText(en, ar)); return true; };
  const daysLeft = t => t.deadline ? Math.round((dateFromKey(t.deadline) - dateFromKey(todayKey())) / 864e5) : null;
  function rank(pool = openTasks()) {
    return pool.map(t => {
      const d = daysLeft(t), why = [];
      let score = (t.priority || 2) * 15;
      if (d !== null) {
        score += d < 0 ? 100 : Math.max(0, 70 - d * 10);
        why.push(d < 0 ? sayText(`${-d} day(s) overdue`, `متأخرة ${-d} يوم`) : d === 0 ? sayText("due today", "موعدها اليوم") : sayText(`due in ${d} day(s)`, `موعدها بعد ${d} يوم`));
      }
      if (t.priority === 3) why.push(sayText("high priority", "أولوية عالية"));
      return { t, score, why: why.join(sayText(", ", "، ")) };
    }).sort((a, b) => b.score - a.score);
  }
  const line = r => `• ${r.t.name} (${fmtMinutes(r.t.minutes || 60)}${r.why ? " · " + r.why : ""})`;
  // Deadlines the current schedule would miss.
  function atRisk() {
    const plan = buildSchedule() || [];
    return openTasks().filter(t => t.deadline && t.deadline >= todayKey()).filter(t => {
      const keys = plan.filter(d => d.blocks.some(b => b.task.id === t.id)).map(d => dateKey(d.date)).sort();
      return !keys.length || keys[keys.length - 1] > t.deadline;
    });
  }
  function recommend(minutes, skip = []) {
    state.minutes = minutes; state.skipped = skip;
    const all = rank().filter(r => !skip.includes(r.t.id));
    if (!all.length && skip.length) return reply("That was everything that's open.", "هذه كل المهام المفتوحة.");
    if (!all.length) return reply("Nothing is open. You're clear.", "لا توجد مهام مفتوحة.");
    const best = (minutes ? all.filter(r => (r.t.minutes || 60) <= minutes) : all)[0];
    const pick = best || all[0];
    state.suggested = pick;
    state.lastTaskId = pick.t.id; persistState();
    const head = !best ? sayText(`Nothing fits fully in ${fmtMinutes(minutes)}. Spend it starting this:`, `لا توجد مهمة تكتمل في ${fmtMinutes(minutes)}. ابدأ في هذه:`) : sayText("I'd do this:", "أقترح هذه:");
    say("bot", head + "\n" + line(pick)); return true;
  }
  function briefing() {
    const top = rank().slice(0, 3), risk = atRisk();
    if (!top.length) return reply("Nothing is open. You're clear.", "لا توجد مهام مفتوحة.");
    let out = sayText("Focus on these:", "ركّز على هذه:") + "\n" + top.map(line).join("\n");
    if (risk.length) out += "\n" + sayText("At risk of missing the deadline: ", "مهام قد يفوت موعدها: ") + risk.map(t => t.name).join(sayText(", ", "، "));
    say("bot", out); return true;
  }
  function smart(raw) {
    const x = clean(raw).replace(/(half an hour|نص ساعه)/, "30 minutes").replace(/(an hour|عندي ساعه|معايا ساعه)$/, m => /^an/.test(m) ? "1 hour" : m.replace("ساعه", "1 ساعه")); let m;
    // Follow-ups to a suggestion.
    const last = state.suggested;
    if (last && /^(something else|another( one)?|not that( one)?|skip( it)?|حاجه تانيه|غيرها|مش دي)$/.test(x)) return recommend(state.minutes, [...state.skipped, last.t.id]);
    if (last && /^(why|why that( one)?|ليه|اشمعنا)$/.test(x)) return reply(`“${last.t.name}” ranks first of what I considered: ${last.why || "nothing more urgent is open"}.`, `«${last.t.name}» الأولى بين المهام التي قارنتها: ${last.why || "لا يوجد ما هو أعجل"}.`);
    if (/^((what s|what is|show( me)?) )?(due |my )?this week$|^(المطلوب |ايه )?الاسبوع ده$/.test(x)) {
      const week = openTasks().filter(t => t.deadline && daysLeft(t) <= 7).sort((a, b) => a.deadline.localeCompare(b.deadline));
      listTasks(week, sayText("Due in the next 7 days, including overdue:", "المطلوب خلال 7 أيام، مع المتأخر:")); return true;
    }
    if ((m = raw.match(/^(?:rename|غير اسم|غيّر اسم)\s+(.+?)\s+(?:to|إلى|الى|لـ)\s+(.+)$/i))) {
      const t = referencedTask(m[1]); if (!t) return true;
      snapshot(); const old = t.name; t.name = m[2].trim(); state.lastTaskId = t.id; commit();
      return reply(`Renamed “${old}” to “${t.name}”.`, `تم تغيير اسم «${old}» إلى «${t.name}».`);
    }
    // Learn nicknames: "when I say bio I mean Biology revision"
    if ((m = raw.match(/^(?:when i say|لما اقول|لما أقول)\s+(.+?)\s+(?:i mean|قصدي|اقصد|أقصد)\s+(.+)$/i))) {
      const t = chooseTask(m[2]); if (!t) return true;
      state.aliases[clean(m[1])] = clean(t.name); persistState();
      return reply(`Got it: “${m[1]}” means “${t.name}”.`, `تمام: «${m[1]}» تعني «${t.name}».`);
    }
    if ((m = x.match(/(?:i (?:have|got)|عندي|معايا|فاضي) (\d+) ?(min|minute|minutes|hour|hours|دقيقه|دقايق|ساعه|ساعات)(?: |$)/))) return recommend(Number(m[1]) * (/^(hour|ساع)/.test(m[2]) ? 60 : 1));
    if (/^(what should i (do|work on)( now| first)?|what now|اعمل ايه( دلوقتي)?|ابدا بايه)$/.test(x)) return recommend();
    if (/^(plan my day|brief me|daily brief|summary of my day|رتب يومي|رتبلي يومي|خطط يومي)$/.test(x)) return briefing();
    if (/(at risk|will i (make|miss)|can i finish everything|هلحق|هيفوتني)/.test(x)) {
      const r = atRisk();
      return r.length ? (listTasks(r, sayText("The schedule doesn't get these done in time:", "الجدول لا ينهي هذه في موعدها:")), true) : reply("Every upcoming deadline fits in the current schedule.", "كل المواعيد القادمة مغطاة في الجدول الحالي.");
    }
    if ((m = raw.match(/^(?:when (?:is|will i do|am i doing)|امتى|إمتى|متى)\s+(.+?)[?؟]*$/i))) {
      const t = referencedTask(m[1]); if (!t) return true;
      const slots = (buildSchedule() || []).flatMap(d => d.blocks.filter(b => b.task.id === t.id).map(b => `• ${fmtDate(dateKey(d.date))} ${toTime(b.from)}–${toTime(b.to)}`));
      state.lastTaskId = t.id;
      say("bot", t.name + "\n" + (slots.join("\n") || sayText("Not on the schedule yet.", "غير مجدولة بعد."))); return true;
    }
    if ((m = raw.match(/^(?:split|break|قسم|قسّم)\s+(.+?)\s+(?:into|to|على|إلى|الى)\s+(\d+)/i))) {
      const t = referencedTask(m[1]), n = Number(m[2]); if (!t) return true;
      if (t.done || n < 2 || n > 8) return reply("I can split an open task into 2 to 8 parts.", "أقدر أقسم مهمة مفتوحة إلى 2 حتى 8 أجزاء.");
      const each = Math.ceil((t.minutes || 60) / n);
      askConfirm(sayText(`Split “${t.name}” into ${n} parts of ${fmtMinutes(each)}?`, `أقسم «${t.name}» إلى ${n} أجزاء، كل جزء ${fmtMinutes(each)}؟`), () => {
        snapshot();
        const parts = Array.from({ length: n }, (_, i) => ({ ...t, id: newId(), name: `${t.name} (${i + 1}/${n})`, minutes: each }));
        data.tasks.splice(data.tasks.indexOf(findId(t.id)), 1, ...parts); state.lastTaskId = parts[0].id; commit();
        reply("Done.", "تم.");
      });
      return true;
    }
    if (/^(move|reschedule|postpone|انقل|اجل) (all |كل )?(the |my )?(overdue|المتاخر|المتاخره)/.test(x)) {
      const late = openTasks().filter(t => t.deadline && t.deadline < todayKey());
      if (!late.length) return reply("Nothing is overdue.", "لا توجد مهام متأخرة.");
      const date = parseTargetDate(raw) || todayKey();
      askConfirm(sayText(`Move ${late.length} overdue task(s) to ${fmtDate(date)}?`, `أنقل ${late.length} مهمة متأخرة إلى ${fmtDate(date)}؟`), () => {
        snapshot(); late.forEach(t => { const c = findId(t.id); c.deadline = date; delete c.pin; }); commit(); reply("Moved.", "تم النقل.");
      });
      return true;
    }
    if (/^(delete|clear|remove|امسح|احذف) (all )?(the |my )?(completed|done|finished|المكتمل|المكتمله|المنتهيه)( tasks)?$/.test(x)) {
      const n = doneTasks().length; if (!n) return reply("There are no completed tasks.", "لا توجد مهام مكتملة.");
      askConfirm(sayText(`Delete ${n} completed task(s)?`, `أحذف ${n} مهمة مكتملة؟`), () => { snapshot(); data.tasks = openTasks(); commit(); reply("Cleared.", "تم المسح."); });
      return true;
    }
    return false;
  }
  // Forgive one-letter typos in command words.
  function fixTypo(raw) {
    const first = raw.split(/\s+/)[0], f = first.toLowerCase();
    const verb = f.length >= 5 && ["finished", "delete", "remove", "postpone", "reschedule", "change"].find(v => v !== f && editDistance(f, v) === 1);
    return verb && matchTasks(raw.slice(first.length)).length ? verb + raw.slice(first.length) : raw;
  }
  const VERBS = "(?=(?:i finished|finished|mark|delete|remove|move|postpone|add|change|make|start|split)\\b)";
  const JOIN = new RegExp(`\\s+(?:and then|and also|then|and|وبعدين|ثم)\\s+${VERBS}`, "i");
  // ---------- Everyday English -> the commands the engine knows ----------
  const MANAGE = "add|delete|remove|move|reschedule|postpone|change|rename|split|undo|see|show|start a|mark";
  const PHRASES = [
    // adding
    [/^(?:remind me to|don't let me forget(?: to)?|i (?:need|have) to remember to|(?:add|create|make) (?:me )?(?:a )?(?:new )?(?:task|reminder|to-?do)(?: (?:to|for|called|named))?:?) (.+)$/, "add $1"],
    [/^(?:put|add|stick|throw) (.+?) (?:on|to|onto|in) (?:my |the )?(?:to-?do )?(?:list|tasks|planner)$/, "add $1"],
    [/^(?:i (?:need|have|ought) to|i've got to|i gotta|i must|i should) (.+)$/, "add $1"],
    // undo, help
    [/^(?:oops|go back|revert(?: that)?|take that back|undo (?:it|the last (?:one|thing|change)))$/, "undo"],
    [/^(?:what can i (?:say|ask)|how do(?:es)? (?:i use (?:you|this)|this work))$/, "help"],
    // lists and summaries
    [/^(?:(?:what are|show(?: me)?|list|see|give me) )?(?:all )?(?:of )?(?:my )?(?:open )?(?:tasks|to-?dos?|(?:to-?do )?list|everything)$|^what(?:'s| is) on my (?:list|plate)$|^what (?:do i (?:have|need) to do|do i have|have i got(?: to do)?)$|^what(?:'s| is) left(?: to do)?$/, "show my tasks"],
    [/^(?:what (?:have i|did i) (?:done|do|finish(?:ed)?|complete[d]?)(?: so far)?|show(?: me)? what i(?:'ve)? (?:did|done|finished))$/, "show completed tasks"],
    [/^(?:what(?:'s| is| do i have)(?: planned| going on| on)?(?: for)?|how(?:'s| does)) (today|tonight|tomorrow)(?: look(?: like)?)?$/, "$1 schedule"],
    [/^how (?:busy am i|much (?:is there|do i have) to do|am i doing)$/, "workload"],
    // advice
    [/^(?:what (?:should|can|do) i (?:do|work on|start(?: with)?|tackle)(?: now| next| first)?|where (?:should|do) i (?:start|begin)|give me something to do|pick (?:a task|something)(?: for me)?|what(?:'s| is) (?:the )?most (?:important|urgent)(?: thing| task)?)$/, "what should i do"],
    [/^(?:help me (?:plan|organi[sz]e)|organi[sz]e|sort out|plan)(?: out)? (?:my day|today)$/, "plan my day"],
    // focus timer
    [/^(?:i (?:want|need) to focus|(?:let me |time to )?focus|start (?:studying|working|a (?:focus )?session)|(?:set|start|run) (?:a |the )?timer)$/, "start focus"],
    // completing
    [/^(?:i(?:'m| am) (?:done|finished)(?: with)?|i(?:'ve| have)? (?:done|did|finished|completed)|(?:i(?:'m| am) )?done with|(?:check|tick|cross) off|wrapped up|finish off) (.+)$/, "finished $1"],
    [/^(?:check|tick|cross) (.+?) off(?: (?:my |the )?list)?$/, "finished $1"],
    [/^(?:mark|set) (.+?) (?:as )?(?:done|complete[d]?|finished)$|^(.+?) is (?:done|finished|complete[d]?)$/, "finished $1$2"],
    // deleting
    [/^(?:get rid of|drop|erase|trash|scrap|bin|kill|nuke) (.+)$|^take (.+?) off(?: (?:my |the )?list)?$/, "delete $1$2"],
    [/^(?:delete|remove) (.+?) from (?:my |the )?(?:list|tasks|planner)$/, "delete $1"],
    // moving and priority
    [/^(?:push|bump|shift|switch) (.+?)(?: back| forward)? (?:to|until|till|for) (.+)$|^(?:do|save) (.+?) (tomorrow|(?:on )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: instead)?$/, "move $1$3 to $2$4"],
    [/^(?:push back|put off|delay) (.+)$/, "postpone $1"],
    [/^(.+?) is (?:really |very |super )?(?:urgent|important|a priority)$|^prioriti[sz]e (.+)$/, "make $1$2 high priority"],
  ];
  function understand(input) {
    let t = input.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim(), before;
    if (/^(add|new task) /i.test(t)) return t;
    do {
      before = t;
      t = t.replace(/^(?:hey|hi|hello|ok|okay|so|um|uh|also|actually|please|pls|plz)[, ]+/i, "")
        .replace(/^(?:can|could|would|will) (?:you|u) (?:please )?/i, "")
        .replace(new RegExp(`^(?:i(?:'d| would) like(?: you)? to|i (?:want|need)(?: you)? to|i wanna|let's|go ahead and) (?=(?:${MANAGE})\\b)`, "i"), "")
        .replace(/[, ]+(?:please|pls|plz|for me|thanks|thank you|right now)$/i, "")
        .replace(/[.!?]+$/, "").trim();
    } while (t && t !== before);
    for (const [from, to] of PHRASES) {
      const re = new RegExp(from.source, "i");
      if (re.test(t)) return t.replace(re, to).replace(/\s+/g, " ").trim();
    }
    return t || input.trim();
  }

  function handle(text) {
    let raw = understand(text);
    if (!raw) return true;
    // Answer to "which one?": a number, an ordinal, or part of the name.
    const choice = state.choice; state.choice = null;
    if (choice) {
      const a = clean(raw), pool = choice.ids.map(findId).filter(Boolean);
      const i = [/^(1|first|the first( one)?|الاولي|الاول)$/, /^(2|second|the second( one)?|التانيه|التاني|الثانيه)$/, /^(3|third|the third( one)?|التالته|التالت|الثالثه)$/, /^(4|fourth)$/, /^(5|fifth)$/].findIndex(r => r.test(a));
      const named = matchTasks(raw, pool);
      const t = i >= 0 ? pool[i] : a.split(" ").length <= 4 && named.length === 1 ? named[0] : null;
      if (t) { state.forced = t; state.lastTaskId = t.id; try { return handle(choice.line); } finally { state.forced = null; } }
    }
    const parts = /^(add|new task|أضف|اضف|ضيف|سجل)\s/i.test(raw) ? [raw] : raw.split(JOIN);
    if (parts.length > 1) {
      for (const p of parts) { if (!handle(p) && !botCommand(p)) botAddTask(p); if (state.choice || state.pending) break; }
      return true;
    }
    if (!state.pending && /^(yes|no|yeah|nope|نعم|لا)$/i.test(clean(raw))) return reply("There's nothing waiting for confirmation.", "لا يوجد شيء ينتظر التأكيد.");
    raw = fixTypo(raw); state.line = raw;
    if (/^(add|new task) /i.test(raw) && !/habit/i.test(raw)) { state.pending = null; botAddTask(raw); return true; }
    if (!state.pending && smart(raw)) return true;
    return handleCore(raw);
  }

  // Keep a small local conversation transcript so the assistant can resume context.
  const originalSay = say;
  let restoring = false;
  say = function(who, message) {
    originalSay(who, message);
    if (restoring) return;
    try {
      const arr = JSON.parse(localStorage.getItem(CHAT_STORE) || "[]");
      arr.push({ who, message: String(message), at: Date.now() });
      localStorage.setItem(CHAT_STORE, JSON.stringify(arr.slice(-80)));
    } catch (_) {}
  };
  try {
    const history = JSON.parse(localStorage.getItem(CHAT_STORE) || "[]");
    if (history.length) {
      restoring = true; $("botLog").replaceChildren();
      for (const m of history.slice(-60)) originalSay(m.who, m.message);
      restoring = false;
    }
  } catch (_) { restoring = false; }

  // Capture newly-created tasks so follow-up messages like "move it to tomorrow" work.
  const originalBotAddTask = botAddTask;
  botAddTask = function(line) {
    const before = new Set(data.tasks.map(t => String(t.id)));
    originalBotAddTask(line);
    const added = data.tasks.find(t => !before.has(String(t.id)));
    if (added) { state.lastTaskId = added.id; persistState(); }
  };

  // ---------- Needle: local model for sentences the rules don't understand ----------
  let model = null;
  const str = d => ({ type: "string", description: d });
  const tool = (description, props = {}) => ({ description, inputSchema: { type: "object", properties: props, required: Object.keys(props) } });
  const TOOLS = {
    add_task: tool("Add a new task or reminder", { text: str("task name with any date, time and duration") }),
    complete_task: tool("Mark an existing task as finished", { task: str("task name") }),
    delete_task: tool("Delete or drop an existing task", { task: str("task name") }),
    move_task: tool("Move or postpone an existing task", { task: str("task name"), when: str("new day or time") }),
    show_tasks: tool("List the open tasks"),
    recommend_task: tool("Suggest what to work on now"),
    plan_day: tool("Summarize and plan today")
  };
  const COMMAND = {
    add_task: a => "add " + a.text, complete_task: a => "finished " + a.task, delete_task: a => "delete " + a.task,
    move_task: a => `move ${a.task} to ${a.when}`, show_tasks: () => "show my tasks",
    recommend_task: () => "what should i do", plan_day: () => "plan my day"
  };
  function loadModel() {
    const at = f => new URL("/assets/needle/" + f, location.href).href;
    return model || (model = import(at("needle.js")).then(m => m.createNeedle({
      model: at("needle3.cact"), wasmUrl: at("needle.wasm"), workerUrl: at("worker.js"), cache: false, tools: TOOLS
    })).catch(e => { console.error("Needle failed to load", e); model = null; return null; }));
  }
  async function askModel(line) {
    if (/[\u0600-\u06FF]/.test(line)) return false; // Arabic is untested with this model
    try {
      const needle = await loadModel(); if (!needle) return false;
      const { toolCalls, confidence } = await needle.generate({ prompt: line });
      if (!toolCalls.length) return false;
      for (const call of toolCalls) {
        const make = COMMAND[call.toolName]; if (!make) return false;
        const command = make(call.input);
        if (confidence !== null && confidence < 0.7) { askConfirm(sayText(`Did you mean “${command}”?`, `هل تقصد «${command}»؟`), () => handle(command)); break; }
        handle(command);
      }
      return true;
    } catch (e) { console.error("Needle", e); return false; }
  }
  loadModel();

  // Replace the old one-shot handler with the richer offline intent layer.
  sendToBot = async function() {
    const input = $("botInput"), raw = input.value.trim();
    if (!raw) return;
    say("me", raw); input.value = "";
    const lines = raw.split(/[\n;؛]+/).map(s => s.trim()).filter(Boolean);
    for (const line of lines) {
      if (handle(line)) continue;
      if (botCommand(line)) continue;
      if (await askModel(line)) continue;
      botAddTask(line);
    }
  };
  $("botSend").onclick = sendToBot;
  $("botInput").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendToBot(); } };

  if (!localStorage.getItem(CHAT_STORE)) {
    say("bot", sayText(
      "I'm Nazmli's offline planner assistant. I can manage tasks, inspect your workload, and help organize your day. Type “help” to see examples.",
      "أنا مساعد نظملي المحلي. أستطيع إدارة المهام ومراجعة ضغط العمل وتنظيم يومك. اكتب «مساعدة» لرؤية أمثلة."));
  }
})();
