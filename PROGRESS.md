# Nazmli (نظّملي) — Development Roadmap & Progress Tracker

> **Workflow Rule:** Work progresses phase by phase. Each milestone ends with a runnable, tested increment. All features from [PROJECT.md](./PROJECT.md) remain in scope across the 6 phases.

---

## Current Status Overview

| Phase | Name | Status | Target Outcome |
|---|---|---|---|
| **Phase 0** | Architecture & Specification | **Approved** | `PROJECT.md`, `ARCHITECTURE.md`, `PROGRESS.md` reviewed and approved |
| **Phase 1** | Core Productivity Application | **In Progress (Milestone 1A Completed; Next: 1B)** | Working offline-first productivity app (EN/AR RTL) |
| **Phase 2** | Gamification Foundation | **Not Started** | Idempotent XP, Levels, Coins, Achievements, Challenges |
| **Phase 3** | Rewards & Customization | **Not Started** | Rewards Shop, Live Previews, Themes/Fonts/Icons/Sounds, Personal Rewards |
| **Phase 4** | Productivity Expansion | **Not Started** | Recurrence, Subtasks/Split, Smart Reschedule, Goals, Notes, Search, Notification Center |
| **Phase 5** | Analytics & Intelligence | **Not Started** | Weekly/Monthly Reports, Duration Advisor, Energy Scheduling, Enhanced AR/EN Assistant |
| **Phase 6** | Advanced Integrations & Desktop | **Not Started** | Sync Adapters, `.ics`/GCal Integration, Full Export/Import, Custom Dashboard, Windows App |

---

## Detailed Phased Plan & Milestones

### Phase 1 — Core Application (Early Working MVP)
*Goal: Deliver a reliable, polished, persistent daily productivity app before layering gamification.*

- **Milestone 1A — Project Scaffold, Design System, & Bilingual RTL Shell**
  - [x] Initialize Vite + React + TypeScript (strict) + Tailwind CSS v4 + Vitest + ESLint.
  - [x] Implement Semantic CSS Token system (Light & Dark baseline modes) and bundled `@fontsource` fonts (EN + AR).
  - [x] Set up `i18next` (`en` / `ar`) with instant language switching, root `dir="rtl" | "ltr"`, and open-canvas shell (Top Header Bar with `Ctrl+K` Quick Jump + Quick Actions + Notification Center + Floating 5-Hub Bottom Pill Dock + Contextual Sub-Tabs).
  - [x] Initialize Dexie.js IndexedDB schema `v1`, repository interfaces, Domain Event Bus, and `navigator.storage.persist()` durability request + browser site-data loss notice.
  - *Deliverable:* Runnable application shell with working EN/AR RTL switch, Light/Dark mode, and persistent settings. *(Verified: `typecheck`, `lint`, 13/13 Vitest tests, `vite build`, and live Vite dev server HTTP 200).*

- **Milestone 1B — Core Task Management & Persistence**
  - [ ] Task domain model & CRUD (title, description, duration, priority, scheduled date, preferred start time, deadline, category, tags, status, archive, postpone).
  - [ ] Category & tag management.
  - [ ] Tasks view with sorting (priority, date, duration, created), quick filters (incomplete/completed/archived), and inline edit/postpone actions.
  - [ ] Basic JSON backup export & restore in Settings (protecting user data from Phase 1 onward).
  - *Deliverable:* Usable persistent task manager.

- **Milestone 1C — Intelligent Planner (v1) & Calendar Views**
  - [ ] Pure TS Scheduling Engine: availability windows (hours, days, breaks, unavailable periods), priority/deadline slot placement, and explicit `UnschedulableDiagnostic` explanations.
  - [ ] Natural-Language Quick Add v1 (AR + EN basic task creation: title, duration, priority, date, time).
  - [ ] Calendar module: Daily, Weekly, Monthly, Agenda views + structured Weekly Timetable; edit scheduled time & move tasks across dates; jump to Today.
  - [ ] Comprehensive Vitest suite for scheduling engine & bilingual parser.
  - *Deliverable:* End-to-end automated day/week planning and calendar visualization.

- **Milestone 1D — Habit Tracker & Pomodoro Focus Timer**
  - [ ] Habit creation, named habit lists (Health, Studying, etc.), daily check-in, weekly completion grid, current/best streak & non-punitive consistency rate.
  - [ ] Pomodoro timer (`focus`, `short_break`, `long_break`), configurable durations & long-break interval, task linking, timestamp-accurate countdown, Web Audio chime, focus session history (distinct from task completion).
  - *Deliverable:* Working habits and focus modules integrated with tasks.

- **Milestone 1E — Dashboard, Settings, & Phase 1 QA**
  - [ ] Dashboard landing view: date & greeting, today's tasks & next task, daily progress bar, upcoming deadlines, today's habits, today's focus count, weekly summary, and quick actions.
  - [ ] Complete Settings screens (Appearance, Language, Planner, Pomodoro, Accessibility text size & reduced-motion).
  - [ ] Playwright E2E verification (EN + AR RTL visual checks, reload persistence).

---

### Phase 2 — Gamification Foundation
*Goal: Add healthy, idempotent motivation tied to real productive output.*

- [ ] Implement `GamificationService` and Dexie `v2` (`rewardLedger`, `achievements`, `challenges`, `userProgression`).
- [ ] Idempotent reward granting (`sourceKey` uniqueness) for tasks, focus sessions, and habits; anti-farming safeguards.
- [ ] Level curve & progression history; Coin currency earned alongside XP.
- [ ] Achievement definitions (milestone badges with progress tracking).
- [ ] Adaptive Daily & Weekly Challenges scaled to actual workload.
- [ ] Reward History log & Celebration Toast/Modal (with Settings toggle to mute/disable).
- [ ] Dashboard integration: Level/XP bar & Active Challenges widget.
- [ ] Unit tests verifying zero duplicate rewards on repeated toggles/reloads and zero XP loss on missed days.

---

### Phase 3 — Rewards Shop & Deep Customization
*Goal: Make earned coins and levels tangibly transform the entire application.*

- [ ] Build Rewards Shop & Inventory views (`catalog`, `inventory`, `equipped` state).
- [ ] Implement item categories with real global effects:
  - [ ] Full Themes (Dark, Light, Nature, Minimalist, Seasonal, Colorful, Elegant/Professional).
  - [ ] Color Palettes & Accent Schemes.
  - [ ] Subtle Application Backgrounds.
  - [ ] Typography / Font Options (EN & AR).
  - [ ] Icon Styles (`<AppIcon />` variants).
  - [ ] Interface Customizations (button styles, calendar & timer faces, progress bar styles, dashboard layouts).
  - [ ] Unlockable Timer & Notification Sounds (Web Audio + CC0 assets).
- [ ] Rarity tiers (`Common` through `Legendary`) tied strictly to milestones/shop prices (no randomness/gambling).
- [ ] Live `<ThemePreviewFrame />` before purchasing or equipping; equip/unequip flows.
- [ ] Personal Rewards module (user-defined real-life rewards & point redemption).

---

### Phase 4 — Productivity Expansion
*Goal: Complete advanced task, planning, goal, note, search, and notification workflows.*

- [ ] Recurring Tasks engine (daily, selected weekdays, weekly, monthly, custom intervals) with preserved completion history.
- [ ] Subtasks, Checklists, and Parent-Child Task Splitting workflow.
- [ ] Conflict Detection engine (overlaps, out-of-hours, deadline risks, daily overload) + visual conflict highlights on Calendar.
- [ ] Smart Rescheduling assistant: detects missed/unfinished tasks and generates user-approved `ScheduleDiff` proposals.
- [ ] Goals & Milestones module (link tasks to milestones, auto-progress, Dashboard active goals widget, milestone XP/achievements).
- [ ] Lightweight Notes module (categories, tags, link to tasks/goals, search).
- [ ] Global Search & Multi-Filter bar across Tasks, Habits, Goals, Notes, Categories, Tags.
- [ ] Centralized Notification Center (history, read/clear, configurable lead-time reminders, sound duration/mute).
- [ ] Focus Enhancements: Distraction-free & full-screen timer mode, optional ambient sounds, keyboard shortcuts.

---

### Phase 5 — Analytics & Intelligence
*Goal: Surface clear, non-judgmental insights and smarter bilingual planning.*

- [ ] Analytics Dashboard: Daily, Weekly, and Monthly reports (completion rate, planned vs. actual time, focus trends, habit consistency, most productive days, postponed tasks, priority distribution, goal progress).
- [ ] RTL-aware charts (`<AnalyticsChart />`) styled with active theme tokens.
- [ ] Task Duration Recommendation engine (historical estimated vs. actual learning).
- [ ] Energy-Aware Scheduling option (user-defined peak/low productivity periods).
- [ ] Expanded Bilingual NL Assistant: edit, delete, complete, postpone, reschedule, change priority, *"what next?"*, schedule summary, plan adjustments, goal-to-tasks breakdown, and multi-turn clarification.

---

### Phase 6 — Advanced Integrations & Windows Desktop
*Goal: Enable multi-device portability, external calendars, customizable layouts, and standalone Windows packaging.*

- [ ] Customizable Dashboard: toggleable widgets, drag/reorder layout, and additional widgets.
- [ ] Full Import & Export: structured JSON, tabular CSV (tasks/analytics), and `.ics` iCalendar import/export.
- [ ] External Calendar Integration (`ICalendarSyncProvider`): `.ics` sync + optional Google Calendar client OAuth2 PKCE adapter + external conflict detection.
- [ ] Cloud Synchronization (`ISyncProvider`): tombstone-aware delta sync with conflict resolution UI using $0 user-controlled adapters (File/Folder Sync, WebDAV, or free self-hosted endpoint).
- [ ] Standalone Windows Desktop Packaging via **Tauri v2** (native tray, OS notifications, native file backup dialog) + installer verification.

---

## Completed Work Log

- **2026-12-12:** Phase 0 reviewed and approved by stakeholder. Updated docs for persistent browser storage durability (`navigator.storage.persist()` + data loss warning), deferred Tauri v2 desktop setup to Phase 6 (treating size figures as estimates), and reaffirmed `NAZMLI_COMPLETE_GUIDE.md` as ultimate source of truth.
- **2026-12-12 (Milestone 1A Complete):** Implemented React + strict TypeScript + Vite + Tailwind CSS v4 scaffold, semantic CSS design tokens (Light/Dark, text size, reduced motion), bundled `@fontsource` fonts (`Inter`, `IBM Plex Sans Arabic`, `JetBrains Mono`), `i18next` EN/AR instant switching with `dir="rtl" | "ltr"`, responsive logical `AppShell`, Dexie `v1` IndexedDB + repository ports + `DomainEventBus`, `BrowserStorageDurabilityService` (`navigator.storage.persist()`), and persistent `SettingsView`. Verified with `npm run typecheck`, `npm run lint`, `npm test` (13/13 passed), `npm run build`, and live Vite dev server HTTP 200.
- **2026-12-13 (Milestone 1A Open-Canvas Shell & Floating Dock Redesign):** Replaced the vertical sidebar with a full-width open-canvas shell: top header bar (brand mark + context, `Ctrl+K` global search/quick-jump launcher, `+ Add` quick-action modal, Notification Center drawer, language/theme toggles, storage pill, Settings trigger), centered 5-hub floating bottom pill dock (`Today`, `Schedule`, `Work`, `Focus & Habits`, `Progress`) with contextual segmented sub-tabs, warm-stone Light / deep-slate Dark CSS tokens, and GPU-composited transitions (`useSlidingIndicator`, `.nz-view-enter`, `.nz-pressable`) honoring reduced motion. Verified with `typecheck`, `lint`, `vitest run` (14/14 passed), and `vite build`.
- **2026-12-13 (Visual Redesign Pass):** Applied the polished twilight visual direction across the design system and shell: variable Bricolage Grotesque/Figtree fonts, IBM Plex Arabic RTL typography, new indigo/coral/mint/sun semantic tokens, ambient aurora/dot atmosphere, richer floating dock with active gradient tab and focus orb, and a real-data Dashboard hero/stat/timeline/habit/focus layout. Added `lint:colors` enforcement for UI source and verified `typecheck`, `lint`, 19 Vitest tests, and production build.
- **2026-12-13 (Focus Session Planning):** Expanded Focus & Pomodoro from manual mode switching into a total-time planner that divides work into configurable focus periods, short breaks, and cycles with a long break. Added automatic sequence advancement, plan preview, linked-task support, and a live SVG remaining-time ring for each focus or break period. Verified with typecheck, lint, 19 Vitest tests, and production build.

---

## Architectural Decision Log

| Date | Decision | Rationale | Reversible? |
|---|---|---|---|
| 2026-12-12 | React + TypeScript + Vite + Tailwind CSS v4 | Fast, $0 OSS stack with native CSS logical properties for RTL and runtime CSS tokens for live themes. | UI decoupled from `src/domain/` |
| 2026-12-12 | IndexedDB via Dexie.js behind `IRepository` | Async storage for large history, compound indexes, schema migrations, zero backend cost. | Yes (`IRepository` port) |
| 2026-12-12 | Deterministic AR/EN Rule NLP Engine behind `IAssistantProvider` | Satisfies $0 budget, zero local AI models, offline reliability, and bilingual command support. | Yes (`IAssistantProvider` port) |
| 2026-12-12 | Tauri v2 deferred to Phase 6 for Windows Desktop | Lightweight WebView2 wrapper (estimated small installer footprint) using $0 OSS tooling; deferred to Phase 6; Electron remains fallback. | Yes (wraps `dist/` web bundle) |

---

## Known Issues & Open Questions

- **Placeholder Sections:** Productivity sections (Dashboard, Planner, Tasks, Calendar, Habits, Focus, Goals, Rewards, Analytics, Notes) currently render honest milestone placeholders until their respective milestones (1B+) are implemented.
- **Headless Browser E2E:** Real-browser Playwright layout/persistence tests are not yet added (scheduled for Milestone 1E); Milestone 1A UI and Dexie persistence were verified via Vitest + React Testing Library + `fake-indexeddb` plus live Vite dev server HTTP check.
- **Browser Storage Risk (Web Mode):** Until Phase 6 cloud/file sync and Phase 1B JSON backup/restore are implemented, user data lives solely in browser IndexedDB (`navigator.storage.persist()` requested where supported) and can be lost if browser site data is cleared.
