# Nazmli (نظّملي) — Technical Architecture

> **Architecture Goal:** Support the complete Nazmli specification cleanly and modularly at **$0 cost**, using free and open-source tools, with **zero local or paid AI dependencies**, strong offline-first persistence, full Arabic RTL support, and clean boundaries so advanced features layer on without rewrites.

---

## 1. Recommended Technology Stack (100% Free & Open-Source)

| Layer | Choice | License | Why Chosen | Reversibility |
|---|---|---|---|---|
| **Language** | TypeScript (Strict) | Apache 2.0 | Prevents schema drift across tasks, planner slots, reward ledgers, and themes; enables pure unit-testable domain engines. | Core language choice |
| **UI & Build** | React + Vite | MIT | Fast HMR, mature ecosystem, tiny static bundles, effortless PWA and Windows desktop wrapping. | UI separated from domain logic |
| **Styling & RTL** | Tailwind CSS v4 + CSS Custom Properties | MIT | Native logical properties (`ms-*`, `pe-*`, `start-*`) for automatic LTR/RTL mirroring; runtime CSS variables drive live themes without rebuilds. | Token-based; easy to extend |
| **Icons** | Lucide React (behind `<AppIcon />`) | ISC | Crisp productivity iconography; wrapper allows unlockable icon styles (stroke, filled, duotone, badge containers). | Wrapped behind component port |
| **Typography** | Self-hosted `@fontsource` (`Inter`, `IBM Plex Sans Arabic`, `Cairo`, `JetBrains Mono`) | SIL OFL / MIT | 100% offline-bundled, zero Google Fonts network dependency, crisp Arabic & Latin pairing + tabular numerals. | Bundled font registry |
| **Local Database** | IndexedDB via **Dexie.js** | Apache 2.0 | Asynchronous, handles large historical datasets cleanly, supports compound indexes, transactional writes, and versioned schema migrations. | Hidden behind `IRepository` ports |
| **Client State** | Zustand | MIT | Minimal boilerplate for active UI state (timer tick, filters, theme preview, celebration queue) without React Context re-render storms. | Thin reactive shell |
| **Schema Validation** | Zod | MIT | Runtime validation for user inputs, natural-language parser outputs, and backup/restore JSON imports. | Isolated at boundaries |
| **i18n & Dates** | `i18next` + `react-i18next` + `date-fns` | MIT | Namespaced EN/AR translations, pluralization rules, tree-shakeable localized date math & formatting. | Standard i18n JSON files |
| **Charts** | Recharts (wrapped in `<AnalyticsChart />`) | MIT | Declarative React charts styled via CSS theme tokens; wrapped to handle RTL axis inversion cleanly. | Swappable behind wrapper |
| **Audio** | Web Audio API + CC0 bundled audio | Web Standard / CC0 | Procedural chimes/ambient focus audio at $0 cost with zero network calls or licensing issues. | `IAudioService` port |
| **Offline / PWA** | `vite-plugin-pwa` (Workbox) | MIT | Installable web app, offline caching, reliable asset loading. | Build plugin |
| **Desktop (Win)** | **Tauri v2** (planned for Phase 6) or Electron | MIT / Apache 2.0 | Uses Windows WebView2 (small estimated installer footprint, low RAM, native tray & OS notifications). Deferred until Phase 6; Electron remains a drop-in fallback if Rust build tooling is unwanted. | **Fully reversible** (wraps `dist/`) |
| **Testing & QA** | Vitest + React Testing Library + Playwright + ESLint | MIT / Apache 2.0 | Fast pure-TS engine tests, component interaction tests, and real-browser RTL/persistence E2E tests. | Dev-only tooling |

### Why This Stack Fits Nazmli's Constraints
- **$0 Cost:** Every dependency is MIT, Apache 2.0, ISC, or SIL OFL. No SaaS databases, no paid auth, no paid APIs.
- **No Local AI Models:** Natural-language parsing is implemented via a deterministic bilingual TypeScript parser (zero GPU/RAM overhead, instant offline execution).
- **Avoids Over-Engineering:** Single TypeScript codebase powers Desktop Web, Mobile Web, PWA, and Windows Desktop without maintaining separate backend servers or native UI codebases.

---

## 2. Modular Layered Architecture

Nazmli separates **pure business logic**, **persistence/external adapters**, and **React UI** so every engine (scheduling, recurrence, gamification, NLP, analytics) can be tested in milliseconds without a browser.

```
+-----------------------------------------------------------------------+
|                        PRESENTATION LAYER (UI)                        |
|  Pages (Dashboard, Planner, Tasks, Calendar, Habits, Focus, Goals,    |
|  Rewards, Analytics, Notes, Settings) + Shared UI + Theme/RTL Shell   |
+-----------------------------------+-----------------------------------+
                                    | calls use-cases / subscribes to stores
                                    v
+-----------------------------------------------------------------------+
|                    APPLICATION SERVICES & EVENT BUS                   |
|  TaskService | PlannerService | HabitService | FocusService           |
|  GoalService | GamificationService | NotificationService | SyncService |
+-------------------+-------------------------------+-------------------+
                    | pure calls                    | port interfaces
                    v                               v
+-----------------------------------+   +-------------------------------+
|        DOMAIN CORE (Pure TS)      |   |    INFRASTRUCTURE ADAPTERS    |
|  - Scheduling & Rescheduling      |   |  - Dexie (IndexedDB) Repos    |
|  - Conflict & Duration Engines    |   |  - In-Memory Repos (Tests)    |
|  - Recurrence Expansion           |   |  - Bilingual Rule NLP Engine  |
|  - Bilingual NLP Parser           |   |  - Web Audio & Notification   |
|  - Idempotent XP/Coin Ledger      |   |  - JSON / CSV / ICS Exporters |
|  - Achievement & Challenge Rules  |   |  - Optional Sync / GCal Ports |
|  - Analytics Aggregators          |   |  - Tauri Desktop Bridge (Opt) |
+-----------------------------------+   +-------------------------------+
```

### Folder Structure

```text
src/
  domain/                  # Zero-framework pure TypeScript logic & unit tests
    models/                # Entities, value objects, Zod schemas
    scheduling/            # Auto-scheduler, rescheduler, conflict detector, duration advisor
    recurrence/            # Recurrence rules & occurrence projection
    nlp/                   # Bilingual (AR/EN) tokenizer, intent/entity parser, context manager
    gamification/          # XP curve, anti-farming rules, achievements, challenges, ledger
    analytics/             # Pure daily/weekly/monthly metric aggregators
  ports/                   # Replaceable interfaces (IRepository, IAssistantProvider, ISyncProvider, ICalendarSyncProvider, IAudioService)
  application/             # Use-case orchestrators + lightweight typed Domain Event Bus
    services/
    stores/                # Zustand reactive state stores
  infrastructure/          # Concrete $0 implementations of ports
    db/                    # Dexie schema, migrations, repository implementations
    nlp/                   # Default offline rule-based assistant provider
    audio/                 # Web Audio synthesizer & sound bank
    notifications/         # In-app notification store + Web/Tauri Notification bridge
    export/                # JSON backup, CSV exporter, iCalendar (.ics) parser/writer
    sync/                  # Optional pluggable sync & external calendar adapters (Phase 6)
  ui/
    design-system/         # Semantic CSS tokens, themes, palettes, fonts, <AppIcon />, layout primitives
    components/            # Reusable domain-agnostic cards, modals, charts, command bar
    features/              # Feature views matching primary navigation sections
    i18n/                  # ar.json & en.json translation bundles + RTL helpers
```

---

## 3. Core Data Model & Cross-Module Relationships

All dates representing calendar days use timezone-safe **`YYYY-MM-DD`** local date strings, while intra-day schedule positions use **integer minutes from midnight (`0–1439`)** alongside UTC epoch timestamps (`createdAt`, `updatedAt`, `completedAt`) for ordering and sync.

### Key Entities
1. **Task (`tasks`)**: `id`, `title`, `description`, `estimatedMinutes`, `actualMinutes`, `priority` (`low | normal | high | urgent`), `scheduledDate?`, `preferredStartMinute?`, `scheduledStartMinute?`, `scheduledEndMinute?`, `deadline?`, `categoryId?`, `tagIds[]`, `status` (`todo | in_progress | completed | archived`), `completedAt?`, `postponeCount`, `parentTaskId?` (task splitting), `subtasks[]` (`id`, `title`, `done`), `recurrence?` (`RecurrenceRule`), `recurrenceSeriesId?`, `occurrenceDate?`, `goalId?`, `milestoneId?`, `reminderMinutesBefore?`, `updatedAt`, `deletedAt?`.
2. **Habit (`habits`) & HabitLog (`habitLogs`)**:
   - `Habit`: `id`, `name`, `listName` (e.g., Health, Studying), `targetDaysPerWeek`, `preferredTime?`, `createdAt`, `archived`.
   - `HabitLog`: `id` (`${habitId}:${date}`), `habitId`, `date` (`YYYY-MM-DD`), `completedAt`.
3. **FocusSession (`focusSessions`)**: `id`, `mode` (`focus | short_break | long_break`), `plannedMinutes`, `actualMinutes`, `linkedTaskId?`, `startedAt`, `endedAt`, `completed` (boolean).
4. **Goal (`goals`) & Milestone (`milestones`)**:
   - `Goal`: `id`, `title`, `description`, `targetDate?`, `status`, `progressPercent`, `createdAt`.
   - `Milestone`: `id`, `goalId`, `title`, `order`, `completed`, `completedAt?`.
5. **Note (`notes`)**: `id`, `title`, `content`, `categoryId?`, `tagIds[]`, `linkedTaskId?`, `linkedGoalId?`, `updatedAt`.
6. **Gamification State & Idempotent Ledger**:
   - `UserProgression`: `totalXp`, `level`, `coinBalance`, `personalPointsBalance`.
   - `RewardLedgerEntry (`rewardLedger`)`: `id`, `sourceKey` (**unique index**, e.g. `task:complete:t123:2026-12-12`), `eventType`, `xpDelta`, `coinDelta`, `personalPointsDelta`, `createdAt`, `description`.
   - `UnlockedAchievement (`achievements`)`: `id`, `achievementKey`, `unlockedAt`, `progress`, `target`.
   - `Challenge (`challenges`)`: `id`, `period` (`daily | weekly`), `dateKey`, `type`, `targetCount`, `currentCount`, `xpReward`, `coinReward`, `completedAt?`.
   - `CatalogOwnership (`inventory`)`: `itemId`, `unlockedAt`, `unlockSource` (`shop | level | achievement`).
   - `PersonalReward (`personalRewards`)`: `id`, `name`, `description`, `pointCost`, `category?`, `redemptionCount`.
7. **Notification (`notifications`)**: `id`, `type`, `titleKey`, `params`, `read`, `createdAt`, `actionTarget?`.
8. **UserSettings (`settings`)**: Language (`ar | en`), RTL flag, active theme/palette/background/font/icon-style/UI-variants, planner preferences (available hours, days, break minutes, unavailable blocks, energy windows), Pomodoro durations, notification sound & reduced-motion preferences, dashboard widget layout.

---

## 4. Subsystem Designs

### 4.1 Intelligent Scheduling Engine & Smart Rescheduler
- **Input:** Incomplete tasks, fixed appointments/unavailable blocks, planner preferences (start/end minute, available days, break buffer, optional energy windows), and external calendar events (when enabled).
- **Slot Allocation Algorithm:**
  1. Build daily free-interval timelines `[startMinute, endMinute]` for the planning horizon (e.g., today + 14 days), subtracting unavailable periods, fixed appointments, and already-locked tasks.
  2. Score unscheduled tasks deterministically using weighted urgency: `deadline proximity` -> `priority` -> `preferredStartMinute` match -> `energy window` alignment (when enabled) -> `duration fit`.
  3. Place tasks into the earliest/best-fit gap leaving `breakMinutes` between consecutive blocks.
  4. **Never fail silently:** Any task that cannot fit produces a structured `UnschedulableDiagnostic` (`INSUFFICIENT_TIME_BEFORE_DEADLINE`, `EXCEEDS_DAILY_CAPACITY`, `OUTSIDE_AVAILABLE_DAYS`, `CONFLICTS_WITH_FIXED_EVENT`).
- **Conflict Detector:** Scans committed schedules and emits actionable `ScheduleConflict` items (`OVERLAP`, `OUT_OF_HOURS`, `DEADLINE_AT_RISK`, `OVERLOAD`) with suggested one-click fixes (move slot, split task, adjust day).
- **Smart Rescheduler:** When tasks are missed or unfinished, generates a **non-destructive `RescheduleProposal`** listing proposed moves and bumped lower-priority tasks with explanations. Changes apply **only after user approval**.
- **Duration Advisor (Phase 5):** Compares historical `estimatedMinutes` vs. `actualMinutes` (logged via Focus timer or manual completion) per category/tag using a trimmed moving average to suggest realistic estimates.

### 4.2 Bilingual Natural-Language Assistant (AR + EN, $0 / No Local AI)
- Implemented behind `IAssistantProvider`:
  - **Default Implementation (`BilingualRuleAssistant`)**: Runs 100% in-browser with zero models and zero API calls.
  - **Pipeline:**
    1. **Text Normalizer:** Converts Arabic-Indic digits (`٠–٩` -> `0–9`), normalizes Arabic character variants (`أ/إ/آ -> ا`, `ة -> ه`, strips diacritics), lowercases English.
    2. **Bilingual Entity Extractor:** Recognizes durations (`2 hours`, `30m`, `ساعتين`, `نصف ساعة`), relative/weekday dates (`today`, `tomorrow`, `Friday`, `غداً`, `بعد غد`, `الجمعة`), deadlines (`before Sunday`, `قبل الأحد`), times (`at 5 PM`, `الساعة 5 مساءً`), and priorities (`high priority`, `أولوية عالية`, `عاجل`).
    3. **Intent Classifier & Action Dispatcher:** Maps commands to structured intents (`CREATE_TASK`, `EDIT_TASK`, `DELETE_TASK`, `COMPLETE_TASK`, `POSTPONE_TASK`, `RESCHEDULE_TASK`, `SET_PRIORITY`, `WHAT_NEXT`, `SCHEDULE_SUMMARY`, `ADJUST_PLAN`, `BREAKDOWN_GOAL`).
    4. **Multi-Turn Context & Clarification:** Stores short-lived dialog state (e.g., candidate tasks when multiple match) and returns structured clarification prompts instead of guessing destructively.
  - **Replaceability:** Any future optional AI provider implements `IAssistantProvider` without touching Planner, Tasks, or UI components.

### 4.3 Idempotent Gamification & Healthy Rewards Engine
- **Domain Event Bus -> `GamificationService`:**
  - When a task, subtask, habit, focus session, milestone, or goal completes, the service constructs a deterministic `sourceKey`:
    - Task: `task:complete:${taskId}:${occurrenceDate ?? 'single'}`
    - Subtask: `subtask:complete:${taskId}:${subtaskId}`
    - Habit: `habit:check:${habitId}:${date}`
    - Focus: `focus:complete:${sessionId}`
  - Inside a single IndexedDB transaction, it checks `rewardLedger.where('sourceKey').equals(key)`. **If present, no duplicate XP or coins are ever granted**—even if the user unchecks and re-checks a task, reloads the page, or re-triggers a reminder.
- **Anti-Farming Rules:**
  - Tasks with `0` or trivial effort below threshold and rapid burst-created tasks (>N tasks created and completed within seconds) apply diminishing returns or require minimum meaningful duration/effort, while **never blocking normal workflow**.
  - XP formula considers base task value + duration weight + priority multiplier (capped reasonably to prevent burnout incentives).
- **Healthy Gamification Guarantees:**
  - Zero XP/coin/streak subtraction on missed days or postponed tasks.
  - All core productivity views (Tasks, Planner, Calendar, Habits, Focus, Goals, Notes, Analytics) are 100% usable from Level 1.
  - Game celebrations/toasts can be muted independently in Settings.

### 4.4 Semantic Design Token & Live Customization Engine
All visual themes, palettes, backgrounds, fonts, icon styles, and UI variants bind to CSS custom properties on `:root` (or a scoped preview container for the Rewards Shop!):

```css
/* Semantic tokens switched dynamically at runtime */
--nz-bg-canvas        /* App backdrop / subtle pattern */
--nz-bg-surface       /* Cards, panels, modals */
--nz-bg-elevated      /* Popovers, hover states */
--nz-text-primary     /* High-contrast main copy */
--nz-text-muted       /* Secondary labels */
--nz-border-subtle    /* Crisp hairlines */
--nz-accent-primary   /* Buttons, active nav, progress */
--nz-accent-soft      /* Tinted badges & highlights */
--nz-font-ui          /* Bundled EN/AR font family */
--nz-radius-control   /* Button/card shape customization */
```

- **True Live Preview:** The Rewards Shop renders a `<ThemePreviewFrame>` with scoped CSS variable overrides (or temporary preview state with an instant *Revert / Apply* banner), letting users inspect an entire theme, font, palette, or timer style before spending coins.
- **Audio Engine:** Uses Web Audio API oscillators/filters for crisp synthesized bells/chimes and gentle ambient soundscapes, paired with unlocked sound profiles—completely free and works offline.

### 4.5 Persistence, Backup/Restore, & Pluggable Sync
- **Storage:** Dexie.js over IndexedDB with typed tables and transactional updates.
- **Persistent Browser Storage & Data Loss Risk:** At initialization, the storage layer invokes `navigator.storage.persist()` (where supported by the browser) to ask the browser not to evict IndexedDB data under storage pressure. Because web storage still resides inside browser site data, clearing browser site data/storage deletes local data; Nazmli surfaces this risk clearly in Settings alongside export/backup reminders.
- **Schema Versioning:** Every Dexie version bump (`db.version(n)`) ships an explicit upgrade function; exported JSON backups carry a `schemaVersion` header validated by Zod before restoring atomically.
- **Zero-Cost Sync & Calendar Ports (Phase 6):**
  - `ICalendarSyncProvider`: Built-in `.ics` iCalendar import/export (works offline with Google/Apple/Outlook calendar files) + optional Google Calendar client OAuth2 PKCE adapter (uses user's own free Google quota, zero Nazmli server cost).
  - `ISyncProvider`: Uses `updatedAt`, `deviceId`, and soft-delete tombstones (`deletedAt`) with deterministic merge + conflict review modal. Zero-cost adapters can target user-chosen file sync (File System Access API / desktop folder sync), WebDAV (e.g., Nextcloud), or user-hosted free open-source storage.

---

## 5. Technical Challenges & Architectural Mitigations

| Area | Key Challenge | Mitigation Strategy |
|---|---|---|
| **Scheduling** | Balancing hard constraints (fixed appointments, deadlines) with soft preferences (energy windows, breaks) and explaining impossible schedules clearly. | Pure constraint-first slot allocator operating on integer minute intervals `[0..1439]`; always outputs explicit `UnschedulableDiagnostic` codes + human-readable EN/AR reasons; Smart Rescheduler previews a `RescheduleProposal` diff for approval. |
| **Scheduling / Recurrence** | Generating infinite recurring tasks without bloating IndexedDB or corrupting past completion records. | Store a single series rule + materialize only the active/completed occurrences (`occurrenceDate` + `recurrenceSeriesId` unique key); future calendar dates project virtually on read. |
| **Persistence & Timer** | Browser background throttling drifts `setInterval` timers; accidental reload or duplicate actions could corrupt progression. | Store `startedAtEpochMs` and compute remaining time from `Date.now()`; commit state inside atomic Dexie transactions; enforce unique `sourceKey` on `rewardLedger`. |
| **Gamification** | Avoiding XP farming and keeping motivation healthy without punishing missed days or gating core productivity tools. | Idempotent ledger, duration/effort weighting with burst caps, zero XP/coin penalties on missed days, informative non-punitive habit consistency metrics, and separate Personal Rewards vs. Cosmetic Shop. |
| **Customization** | Allowing mix-and-match themes, palettes, backgrounds, fonts, and layouts without breaking contrast or legibility. | Curated semantic token sets validated against WCAG contrast ratios; background layers sit behind translucent/solid elevated surfaces so text contrast never drops. |
| **Arabic RTL & BiDi** | Mixed Arabic/English text, mirrored layouts, directional icons, calendar grids, charts, and Arabic date/number formatting. | Root `dir="rtl" | "ltr"` driven by active language; CSS logical properties (`ms-*`, `pe-*`, `start-*`) everywhere; `dir="auto"` on user content; explicit RTL axis config on charts; bundled `IBM Plex Sans Arabic` / `Cairo` fonts; explicit icon-mirroring whitelist. |

---

## 6. Reversible Decisions & Desktop Strategy

1. **Web-First + Tauri v2 Windows Wrapper (Deferred to Phase 6, Reversible):**
   - Building Nazmli as a standard Vite + React + TypeScript web app keeps 100% of features runnable in any modern browser, with zero desktop-specific setup required until Phase 6.
   - Packaging for Windows in Phase 6 via **Tauri v2** wraps the built `dist/` bundle with native OS notifications, system tray, and optional local file backup (estimated compact installer footprint compared to bundled-browser runtimes, at $0 cost). If Rust build tooling is ever undesired, **Electron** can wrap the exact same `dist/` bundle without changing application code.
2. **IndexedDB (Dexie) via `IRepository` Ports (Reversible):**
   - All data access goes through repository interfaces, enabling fast in-memory testing today and optional SQLite storage in a desktop build later without touching domain logic or UI.
3. **Rule-Based Bilingual NLP via `IAssistantProvider` (Reversible):**
   - Ships functional, offline, and free on day one, while remaining cleanly replaceable if a user/developer later connects an optional provider.
