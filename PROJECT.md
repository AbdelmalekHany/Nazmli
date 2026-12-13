# Nazmli (نظّملي) — Complete Product Requirements Specification

> **Source of Truth:** [NAZMLI_COMPLETE_GUIDE.md](./NAZMLI_COMPLETE_GUIDE.md) remains the ultimate source of truth for Nazmli. No original requirements have been silently removed or simplified.

---

## 1. Product Overview & Constraints

- **Product Name:** Nazmli (نظّملي)
- **Category:** Personal productivity, task management, time management, habit tracking, goal management, and focus application.
- **Target Platforms:**
  - **Primary:** Web application optimized for desktop monitors and laptops.
  - **Responsive:** Full responsive support for tablets and mobile screens.
  - **Desktop Packaging:** Suitable for packaging as a standalone Windows desktop application.
- **Product Vision:** An integrated all-in-one personal productivity experience where planning, execution, personal development, analytics, and healthy motivation work together cohesively. Nazmli is a polished productivity product with subtle game-inspired progression—**never** a video game with a planner attached.

### 1.1 Core Product Principles
1. **Practicality:** Every feature solves a real productivity problem.
2. **Simplicity:** Clean, easy-to-navigate interface even as capabilities grow.
3. **Flexibility:** Users adapt schedules, preferences, and layouts to their routines.
4. **Motivation:** Progress is visible, meaningful, and rewarding.
5. **Personalization:** Users gradually unlock meaningful ways to customize the application itself.
6. **Healthy Productivity:** Encourages consistency without guilt, pressure, punishment, or unhealthy competition.
7. **Integration:** All modules share data and communicate seamlessly rather than acting like isolated tools.

### 1.2 Project Constraints ($0 Budget & Independence)
- **$0 Cost:** Must use free and open-source technologies and standards exclusively. No paid APIs, paid cloud hosting, or subscriptions.
- **No Local AI Models:** Do not install or run local AI/LLM models.
- **Offline-First & AI-Independent Core:** Core planning, scheduling, and productivity features must work completely offline without relying on external AI services or cloud connectivity.

---

## 2. Application Structure & Navigation

Primary navigation sections (grouped cleanly to avoid overcrowding):
1. **Dashboard** (Main landing page)
2. **Planner** (Intelligent auto-scheduler, preferences, NL assistant, smart rescheduling)
3. **Tasks** (Task list, categories, tags, subtasks, recurring tasks, splitting)
4. **Calendar** (Monthly, weekly, daily, agenda/list views, weekly timetable)
5. **Habits** (Daily check-ins, habit lists, streaks, consistency insights)
6. **Focus / Pomodoro** (Focus timer, breaks, task linking, focus history, ambient/timer audio)
7. **Goals** (Long-term goals, milestones, linked tasks, progress tracking)
8. **Rewards** (XP/Levels, Coins, Achievements, Daily/Weekly Challenges, Rewards Shop, Inventory, Personal Rewards)
9. **Analytics** (Daily stats, weekly & monthly reports, trends, duration accuracy)
10. **Notes** (Lightweight notes linked to tasks/goals, accessible cleanly via navigation or integrated workspace)
11. **Settings** (Appearance, Language/RTL, Notifications, Planner, Pomodoro, Accessibility, Data Backup/Sync)

Global utilities accessible across sections:
- **Global Search & Filtering**
- **In-App Notification Center**
- **Quick Actions** (Add Task, Natural-Language Quick Add, Start Focus Session, Log Habit)

---

## 3. Functional Requirements by Module

### 3.1 Dashboard (`REQ-DASH`)
- Main landing page upon opening Nazmli.
- **Displayed Information (Daily Overview):**
  - Today's date (localized in EN/AR) and personalized greeting.
  - Today's planned tasks and what is the next scheduled/priority task.
  - Completed vs. remaining tasks and daily progress indicator.
  - Upcoming tasks and deadlines.
  - Habit completion overview for today.
  - Focus sessions completed today.
  - Current level and XP progress bar.
  - Active daily/weekly challenges.
  - Active goals and their progress.
  - Weekly progress summary.
- **Quick Actions:** Add task, start a focus session, record a habit completion.
- **Customization:** Users can choose which dashboard widgets are visible, rearrange widget layout, and unlock additional layouts/widgets.

### 3.2 Task Management (`REQ-TASK`)
- **CRUD & Lifecycle:** Create, edit, organize, schedule, postpone, complete, archive completed tasks, and delete tasks.
- **Task Properties:**
  - Task name
  - Description / notes
  - Estimated duration (plus actual time tracked from focus sessions / completion logs)
  - Priority level: `low`, `normal`, `high`, `urgent`
  - Scheduled date & optional preferred start time
  - Optional deadline
  - Category and custom tags
  - Completion status (and completion timestamp)
  - Subtasks and checklists
  - Recurrence settings
  - Optional reminders (customizable lead time)
  - Parent-child relationship (for split tasks) and linked Goal / Milestone
- **Task Organization:**
  - Create, rename, color-code, and delete categories.
  - Create and attach custom tags.
  - Search and filter tasks (status, priority, date, category, deadline, goal).
  - Sort by priority, scheduled/deadline date, duration, or creation date.
  - Toggle viewing completed and incomplete tasks; archive completed tasks.
  - Quick inline editing and one-click postpone.
- **Recurring Tasks:**
  - Intervals: every day, selected days of the week, every week, every month, and custom intervals.
  - Automatically generates the next occurrence upon completion/rollover **without duplicating or losing previous completion records**.
- **Task Splitting:**
  - Divide large tasks into smaller manageable steps (subtasks or linked child tasks), preserving the relationship between parent task and steps.

### 3.3 Intelligent Planner (`REQ-PLAN`)
- **Scheduling Preferences:**
  - Available starting time and ending time.
  - Available days of the week.
  - Preferred task start times.
  - Break duration between scheduled tasks.
  - Optional unavailable periods (blocked time windows / fixed appointments).
  - Scheduling preferences & optional preferred productive/energy work periods.
- **Automatic Scheduling Engine (Pure, Deterministic, UI-Independent):**
  - Reads incomplete tasks, estimated durations, priorities, deadlines, fixed appointments, and user availability.
  - Identifies valid open time slots and places tasks appropriately.
  - Never schedules tasks outside available hours or on unavailable days.
  - Displays the resulting schedule clearly.
  - **Explainability:** When a task cannot be scheduled, explicitly explains *why* (e.g., conflicts, insufficient available hours, deadline already passed) instead of silently ignoring it.
- **Natural-Language Task Assistant (Arabic & English):**
  - Parses natural-language input in both **Arabic** and **English** (e.g., *"Study mathematics for two hours tomorrow"*, *"I have a dentist appointment Friday at 5 PM"*, *"ادرس الرياضيات ساعتين غداً"*).
  - Extracts: task name, duration, priority, scheduled date, deadline, preferred time -> creates and schedules the task where possible.
  - **Expanded Assistant Capabilities:**
    - Add, edit, delete, mark completed, postpone, reschedule, and change priorities of tasks.
    - Answer *"What should I work on next?"* and provide schedule summaries.
    - Request adjustments to the daily plan.
    - Break broad goals into smaller actionable tasks.
    - Maintain conversation context and ask clarifying questions when a request is ambiguous.
  - **Architecture Rule:** Works offline without paid/local AI models via a bilingual rule/lexicon engine; any optional AI enhancement must sit behind a replaceable service interface without making the core planner dependent on it.
- **Smart Rescheduling:**
  - Detects missed or unfinished scheduled tasks.
  - Preserves original priority and deadline, inspects remaining available time, finds conflict-free replacement slots, and presents proposed changes for **user approval** (never silently rearranges the entire schedule without explaining what changed).
- **Conflict Detection:**
  - Detects overlapping tasks, tasks extending past available hours, insufficient time before a deadline, and unrealistic daily workloads; proposes practical alternatives.
- **Task Duration Recommendations:**
  - Analyzes historical estimated vs. actual completion durations to suggest more realistic estimates for future tasks.
- **Energy-Aware Scheduling (Optional):**
  - Users mark peak vs. lower-energy periods; planner places demanding/high-priority tasks in peak periods and lighter tasks in lower-energy windows.

### 3.4 Calendar & Weekly Timetable (`REQ-CAL`)
- **Views:**
  - Monthly calendar
  - Weekly calendar
  - Daily schedule
  - Agenda / list view
  - Structured Weekly Timetable (clear day-by-day time-grid overview)
- **Capabilities:**
  - Display scheduled tasks, deadlines, completed tasks, and fixed/external events.
  - Move tasks between dates and edit scheduled times directly.
  - Navigate smoothly across months/weeks/days and quick-jump to Today.
  - Visually highlight scheduling conflicts.
- **External Calendar Integration (Optional):**
  - Import events from external calendars (standard `.ics` iCalendar) and export Nazmli schedules (`.ics` / JSON / CSV).
  - Optional Google Calendar integration (behind a replaceable adapter) and conflict detection against external events.

### 3.5 Habits (`REQ-HAB`)
- Create, edit, and delete custom habits.
- Organize habits into named life-area lists (e.g., Health, Studying, Personal development, Daily routines).
- Daily check-in / completion toggle.
- **Habit Insights (Informative, Non-Punitive):**
  - Weekly completion history grid.
  - Current streak and best streak.
  - Overall completion rate and weekly consistency.
  - Historical progress view.
  - Missed days must never feel punitive or trigger penalties.

### 3.6 Focus & Pomodoro Timer (`REQ-FOC`)
- **Modes:** Focus session, Short break, Long break.
- **Configuration:** Custom durations for focus, short break, and long break; number of focus sessions before a long break; sound notifications and volume/duration controls.
- **Controls & Workflow:**
  - Start, Pause, Resume, Reset, Switch modes.
  - Select and link the active task being worked on.
  - Display current session progress and cycle count.
  - Track completed focus sessions and log actual focus minutes toward the linked task and analytics.
- **Separation of Concerns:** Completing a focus timer logs a focus session and grants focus statistics/rewards, **without** automatically marking the linked task as completed.
- **Enhanced Focus Experience:**
  - Distraction-free focus mode & full-screen timer view.
  - Optional ambient sounds.
  - Focus history log + daily and weekly focus statistics.
  - Keyboard shortcuts for timer control.

### 3.7 Goals & Milestones (`REQ-GOAL`)
- Create and manage long-term goals (e.g., finish a course, complete a project, learn a skill, prepare for an exam, read a book).
- **Goal Properties:** Title, description, target date, progress percentage, related tasks, milestones, completion status.
- Break goals into ordered or checklist **Milestones** and link tasks directly to goals or specific milestones.
- Auto-calculate goal progress from completed milestones/linked tasks (or manual override where appropriate).
- Display active goals on the Dashboard; award XP, coins, and achievements upon reaching milestones and completing goals.

### 3.8 Gamification & Rewards (`REQ-GAM`)
- **Design Direction:** Lightweight progression rewarding genuine productivity through **app themes and interface customization**—**no** virtual worlds, gardens, islands, rooms, or avatars/characters.
- **XP & Levels:**
  - Earned from: completing tasks, subtasks, focus sessions, habits, milestones, goals, and daily/weekly challenges.
  - Scales fairly with task difficulty/priority and estimated/focused effort.
  - Anti-farming protection: creating/completing trivial tasks in bulk must not grant exploitable XP; idempotent ledger prevents duplicate XP on toggle/reload/notifications.
  - Level progression: current level, current XP, XP required for next level, progression history, gradual achievable curve, unlocking badges/themes/customization items/exclusive elements.
- **Coins (Reward Currency):**
  - Separate from XP; earned via productive actions, challenges, and achievements; spent in the Rewards Shop.
- **Achievements:**
  - Meaningful milestones (e.g., first 10 tasks, 10 focus sessions, 7-day habit consistency, weekly plan completed, goal reached, high-priority tasks completed).
  - Properties: Name, description, unlock condition, reward (XP, coins, or exclusive item), progress indicator.
- **Rewards Shop & Inventory:**
  - Categories:
    1. **Themes:** Full-app visual presets (Dark, Light, Nature-inspired, Minimalist, Seasonal, Colorful, Elegant/Professional) affecting surfaces, typography, accents, and component styling.
    2. **Color Palettes:** Accent colors and coordinated color schemes.
    3. **Backgrounds:** Subtle, clean application backgrounds/patterns.
    4. **Typography:** Additional font pairings and typography styles (EN & AR).
    5. **Icons:** Alternative icon styles/sets.
    6. **Interface Customization:** Button styles, calendar appearances, timer appearances, dashboard layouts, progress bar styles, subtle decorative elements.
    7. **Sounds:** Unlockable timer chimes, notification sounds, and optional UI/celebration SFX.
  - **Item Properties:** Name, live preview, description, category, rarity (`Common`, `Uncommon`, `Rare`, `Epic`, `Legendary`), unlock method (coin price, level milestone, achievement, seasonal/goal), ownership status, equipped status.
  - **Live Preview & Equipping:** Users can preview any theme or customization item before purchasing or equipping, and freely equip/unequip owned items.
  - **Rarity Rule:** Reflects milestone exclusivity—**zero** gambling, loot boxes, or randomized paid/coin packs.
- **Daily & Weekly Challenges:**
  - Optional adaptive challenges matched to the user's real workload and schedule (e.g., complete 3 planned tasks today, finish 2 focus sessions, progress an active goal, finish a postponed task, complete a weekly review).
- **Personal Rewards (Real-Life):**
  - Users define custom real-life rewards (name, description, point cost, optional category) and redeem points when earned. Optional and separate from the cosmetic Rewards Shop.
- **Healthy Gamification Rules (Strict):**
  - Never deduct XP for missed days.
  - Never punish users for postponing tasks.
  - Never lock core productivity features behind levels.
  - Never encourage excessive/unhealthy work hours.
  - Login streaks are never the primary progression driver.
  - Users can disable game-related celebrations/notifications at any time.
- **Notifications & Celebrations:**
  - Restrained, polished, optional visual and audio celebrations for level-ups, achievements, challenges, and unlocked items.

### 3.9 Analytics & Productivity Insights (`REQ-ANL`)
- **Daily Statistics:** Tasks completed/remaining, planned vs. completed time, focus sessions completed, habits completed, goal progress.
- **Weekly Reports:** Tasks completed, completion rate, total focus time, habit consistency, most productive days, postponed tasks, goal progress.
- **Monthly Reports:** Broader productivity trends and consistency over time.
- **Additional Insights:** Estimated vs. actual task duration accuracy, task completion trends, priority distribution, habit consistency over time, focus session trends, long-term goal progress.
- **Presentation:** Clean charts and readable non-judgmental summaries.

### 3.10 Notifications & Reminders (`REQ-NOTIF`)
- **Triggers:** Upcoming scheduled task start (configurable lead time), upcoming deadlines, habit reminders, challenge updates, achievement unlocks, level progression, weekly summaries.
- **Audio & Behavior:** Selectable sounds, configurable sound duration, mute/disable option, anti-spam rules.
- **Notification Center:** In-app drawer/panel to view notification history, mark as read, clear notifications, and adjust notification preferences.

### 3.11 Notes & Personal Organization (`REQ-NOTE`)
- Lightweight note-taking: create, edit, delete notes.
- Organize with categories and tags.
- Link notes to specific tasks or goals.
- Fast search across note titles and content.

### 3.12 Global Search & Filtering (`REQ-SRCH`)
- Fast, predictable global search and section-level filtering across Tasks, Habits, Goals, Notes, Categories, and Tags.
- Supported filters: completion status, priority, date/range, category, deadline, associated goal.

### 3.13 Personalization, Language (AR/EN RTL), & Accessibility (`REQ-SET`)
- **Appearance:** Light/dark mode, themes, backgrounds, accents, text size, font selection, interface style customization, live previews.
- **Bilingual Arabic & English Support:**
  - Full UI translation with instant switching.
  - Complete **Arabic RTL** support: mirrored layout, logical alignment, Arabic typography, bidirectional (`BiDi`) text handling for mixed Arabic/English titles, and localized date/time formatting.
- **Preferences:** Notifications, Planner (hours/days/breaks/energy), Pomodoro timings.
- **Accessibility:** Adjustable text size, WCAG-compliant contrast across themes, clear visual hierarchy, full keyboard navigation, `prefers-reduced-motion` + explicit reduced-motion toggle.

### 3.14 Data Management, Persistence, & Sync (`REQ-DATA`)
- **Local Persistence:** All user data (tasks, schedules, habits + history, focus sessions, goals/milestones, notes, XP/coins ledger, achievements, owned/equipped customization items, settings) persists reliably across sessions.
- **Browser Storage Durability & Risk Notice:** In web mode, Nazmli requests persistent browser storage (`navigator.storage.persist()`) where supported to minimize automatic browser eviction, and informs users clearly that clearing browser site data/cache can result in permanent local data loss unless exported/backed up.
- **Backup & Restore:** Full application state export and validated restore.
- **Import & Export:** JSON (full backup / structured tasks) and CSV (tabular reports/tasks), plus `.ics` for schedules.
- **Cloud Synchronization (Optional / Phase 6):** Multi-device sync behind an isolated adapter with conflict detection/resolution and zero requirement for cloud connectivity to use the app.

---

## 4. Core System Dependencies & Integration Map

```
[Tasks] <---> [Intelligent Planner] <---> [Calendar / Timetable]
   |   \             |                           |
   |    \            v                           v
   |     +---> [Focus / Pomodoro]          [Notifications]
   |                 |                           ^
   v                 v                           |
[Goals & Milestones] +--> [Gamification Ledger] -+
   ^                         |         |
   |                         v         v
[Notes]               [Rewards Shop]  [Analytics]
                             |
                             v
                   [Theme & Audio Engine]
```

- **Tasks <-> Planner <-> Calendar:** Tasks supply duration, priority, deadline, and recurrence; Planner computes conflict-free time slots and rescheduling proposals; Calendar renders and allows direct manipulation of scheduled slots.
- **Tasks & Goals <-> Focus:** Focus sessions attach to a task, record actual time spent (feeding Duration Recommendations and Analytics), and contribute to Task/Goal effort without auto-completing the task.
- **Tasks, Habits, Focus, Goals -> Gamification Ledger:** Domain completion events emit idempotent reward events (`sourceKey`) to award XP/coins, update Challenge progress, and evaluate Achievement triggers.
- **Gamification -> Theme & Audio Engine:** Purchased/unlocked items immediately unlock real visual tokens (themes, palettes, fonts, icons, layouts) and Web Audio/bundled sounds applied globally.
- **All Modules -> Analytics, Search, Backup/Sync:** Read-only aggregators compute daily/weekly/monthly insights; Search indexes entities uniformly; Backup/Sync serializes the unified domain store.
