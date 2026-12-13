# Nazmli (نظّملي) — Visual Redesign Brief for the Coding Agent

You are restyling the existing Nazmli app (React + Vite + TypeScript strict + Tailwind CSS v4 + Zustand + Dexie + i18next, EN/AR RTL). Milestone 1A is complete: an open-canvas shell with a header and a floating 5-hub bottom dock already exists. Your job is to give the **whole application** a new, polished, lively visual identity and apply it consistently to the Dashboard and every other page.

**Visual reference:** `nazmli-dashboard.html` (a static mockup, provided with this brief). Open it in a browser in light mode, dark mode, narrow width, and with the language button (RTL) before you start. It is the target look and feel. It is a **reference, not source code**: do not paste its HTML/CSS into the app. Rebuild it as proper React components, Tailwind classes, and semantic tokens.

**Priority order when instructions conflict:**
1. `NAZMLI_COMPLETE_GUIDE.md` (functional rules, healthy gamification, no fake features, no avatars/characters/virtual worlds)
2. `ARCHITECTURE.md` (stack, layers, `--nz-*` tokens, `<AppIcon />`, ports)
3. This brief (visuals and motion)

---

## 1. Rules that must never be broken

1. **No hardcoded colors in components.** Every color, shadow, radius, and blur comes from a semantic CSS token (`--nz-*`) so the future Rewards Shop themes (Phase 3) can restyle everything by swapping tokens. No `#hex`, `rgb()`, or Tailwind palette colors like `bg-indigo-500` inside `src/ui/features` or `src/ui/components`. Hex values live only in `src/ui/design-system/tokens.css` and theme files. Add a lint/grep check script that fails on hex colors outside the design-system folder.
2. **No Google Fonts or any network font/CDN.** Fonts are bundled with `@fontsource` / `@fontsource-variable` (offline-first). Use: `@fontsource-variable/bricolage-grotesque` (display), `@fontsource-variable/figtree` (UI body), `@fontsource/ibm-plex-sans-arabic` (weights 400, 600, 700). Keep `JetBrains Mono` only if something already uses it.
3. **No fake data.** The mockup contains placeholder tasks, habits, XP, streaks, goals, and quotes. In the real app, every number and list item comes from the real stores/services. If a feature is not built yet (see `PROGRESS.md`), either omit that widget or show a well-designed empty state that is honest ("No habits yet — create your first one"). Never invent XP, levels, streaks, or goals before Phase 2/4 exist.
4. **All visible text goes through i18next** (`en.json` + `ar.json`). No literal strings in JSX. Add every new key to both files with natural Arabic (not machine-literal).
5. **Icons only via `<AppIcon />`** (Lucide behind the wrapper). Do not use emoji as UI icons (the mockup's 🔥 and habit emojis must become `AppIcon`s).
6. **CSS logical properties only** (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `border-s`, etc.). Never `left/right/ml/mr/pl/pr` for layout. Directional icons (chevrons, arrows) must flip in RTL.
7. **Do not break behavior.** Keep existing routes, stores, the sliding indicator hook, the `Ctrl+K` launcher, the Add modal, the Notification Center, and the 14 passing tests. This is a presentation-layer change.
8. **Accessibility is a requirement:** WCAG AA contrast (4.5:1 for body text, 3:1 for large text and UI), visible keyboard focus on everything, correct ARIA, full keyboard use, `prefers-reduced-motion` **and** the in-app reduced-motion setting both honored.
9. **Restraint note.** The Complete Guide asks to avoid "excessive gradients, unnecessary decorations, crowded dashboards, oversized cards." The owner has approved this richer direction, so follow this brief, but keep gradients to the **only** places listed in section 4.4. Everything else is flat tinted surface. Do not add decoration that is not specified here.

---

## 2. Design tokens (`src/ui/design-system/tokens.css`)

Keep the existing token names and **add** the new ones. Light is the default `:root`; dark is `[data-theme="dark"]` (use whatever attribute the app already uses). Values below are the starting palette from the mockup. Verify contrast and adjust the lightness slightly if a pair fails AA.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--nz-bg-canvas` | `#eef0f7` | `#0b0d22` | page backdrop |
| `--nz-bg-surface` | `#ffffff` | `#14173a` | cards, popovers |
| `--nz-bg-elevated` | `#f4f5fb` | `#1b1f4a` | inner tiles, inputs, hover |
| `--nz-text-primary` | `#15183a` | `#f1f2ff` | main copy |
| `--nz-text-secondary` | `#555b7e` | `#a9aed3` | supporting copy |
| `--nz-text-muted` | `#6a7094` | `#8a90bb` | labels (must pass 4.5:1; the mockup's `#8f94b3` is too light for text) |
| `--nz-border-subtle` | `rgba(21,24,58,.09)` | `rgba(255,255,255,.09)` | hairlines |
| `--nz-accent-primary` | `#3a3fd8` | `#7c80ff` | primary actions, active states |
| `--nz-accent-secondary` | `#6d5bff` | `#a18bff` | gradient partner |
| `--nz-accent-soft` | 12% of primary | 18% of primary | tinted badges |
| `--nz-sun` | `#ffb21e` | `#ffc24a` | warm highlight, focus, streak |
| `--nz-coral` | `#ff6a55` | `#ff8470` | urgent, high priority, notification dot |
| `--nz-mint` | `#10b981` | `#34d399` | success, completed, habits |
| `--nz-on-accent` | `#ffffff` | `#0b0d22`-ish (verify) | text on accent fills |
| `--nz-on-sun` | `#3a1d00` | `#3a1d00` | text on sun fills |

Also add:
- **Radii:** `--nz-radius-card: 24px`, `--nz-radius-inner: 18px`, `--nz-radius-control: 14px`, `--nz-radius-small: 10px`, `--nz-radius-pill: 999px`.
- **Shadows:** `--nz-shadow-card` (soft, tinted toward the accent in light mode; deeper and neutral in dark), `--nz-shadow-pop` (popovers, dock), `--nz-glow-accent`, `--nz-glow-sun`.
- **Ambient tokens:** `--nz-aurora-1..4` (violet, amber, teal, rose), `--nz-aurora-opacity` (about .26–.5 light, about .2 dark), `--nz-dots-opacity`, `--nz-grain-opacity`, `--nz-grain-blend` (multiply in light, screen in dark).
- **Hero scene tokens:** `--nz-hero-sky-top/mid/low/horizon`, `--nz-hero-city-back`, `--nz-hero-city-front`, `--nz-hero-star`. Defaults reproduce the twilight sky from the mockup; they exist so a future theme can change the scene (a Nature theme could be green).
- **Fonts:** `--nz-font-display: "Bricolage Grotesque Variable","IBM Plex Sans Arabic",system-ui,sans-serif`, `--nz-font-ui: "Figtree Variable","IBM Plex Sans Arabic",system-ui,sans-serif`. When `dir="rtl"` (or `:lang(ar)`), put IBM Plex Sans Arabic **first** in both stacks.
- **Type scale (rem, at the base text-size setting):** page title `clamp(1.9rem, 4vw, 2.75rem)` display 700; hero clock `clamp(2.9rem, 7vw, 4.75rem)` display 700; card title `1.0625rem` display 600; stat number `1.75rem` display 700 `tabular-nums`; body `0.9375rem` UI 400/500; small label `0.78rem` 500; micro `0.72rem` 600. Letter-spacing is slightly negative on display sizes in Latin (`-0.03em`) and **must be `0` in Arabic**, because negative tracking breaks Arabic letter joining. Add `:lang(ar), [dir="rtl"] { letter-spacing: 0 }` for display text. Numbers use `font-variant-numeric: tabular-nums`.
- All sizes scale with the existing text-size setting (use rem, not px, for type).

---

## 3. Ambient background (`<AmbientBackground />`, mounted once in `AppShell`)

Three fixed layers behind everything (`position: fixed; inset: 0; pointer-events: none; z-index: 0`; the app content sits at `z-index: 1`):

1. **Aurora:** 4 large blurred circles (about 380–520px, `filter: blur(90px)`) using `--nz-aurora-1..4`. Positions: top-start corner, mid-end edge, bottom-center, lower-start. Each drifts slowly with `transform: translate(…) scale(…)` over about 28s, `ease-in-out`, `alternate`, with staggered negative delays. Use only `transform` (GPU-composited). Positions use logical offsets (`inset-inline-start/end`) so they mirror in RTL.
2. **Dot grid:** a `radial-gradient` of 1px dots every 24px using `--nz-text-primary` at about 22% mixed with transparent, masked by an elliptical radial mask so it fades out toward the edges (`mask-image`). Opacity from `--nz-dots-opacity`.
3. **Grain:** a tiny inline SVG `feTurbulence` noise as a `data:` URL background, `opacity: var(--nz-grain-opacity)`, `mix-blend-mode: var(--nz-grain-blend)`.

Rules: pause the aurora animation when `document.hidden` or when reduced motion is on (static blobs remain). Never let this layer receive pointer events or affect layout. It must not reduce text contrast; if any text sits directly on it, verify AA.

---

## 4. Component primitives (`src/ui/components/*` and `src/ui/design-system/*`)

Build these as small reusable components with typed props. Each must support light/dark, EN/AR, focus-visible, and reduced motion. Build a dev-only **Design Gallery** route (`/__design`, excluded from production builds) that renders every primitive in all four combinations (light/dark x LTR/RTL) so you can verify them.

### 4.1 Surfaces
- **`<Card tint="primary|mint|sun|coral|violet" tint2=...>`**: `--nz-radius-card`, 1px `--nz-border-subtle`, `--nz-shadow-card`, padding 22px (16px on mobile). Background is layered: two soft radial glows (one from the top-end corner at about 14–16% tint, one from the bottom-start corner at about 9–10% second tint, each fading by about 70%) over `--nz-bg-surface` mixed about 86% with transparent plus `backdrop-filter: blur(16px)` so the ambient layer shows through slightly. Different cards in the same view should use **different tint pairs** (e.g. schedule = primary/coral, habits = mint/sun, focus = sun/violet, tasks = coral/primary) so the page feels colorful but coherent.
- **Card hover (pointer devices only):** lift `translateY(-3px)` (300ms), border shifts toward the tint, and a **cursor spotlight**: a `radial-gradient(260px circle at var(--mx) var(--my), rgba(255,255,255,.4) → transparent)` overlay whose `--mx/--my` are set from `pointermove` (throttle with `requestAnimationFrame`; in dark mode use about 7% white). Implement as one shared `useSpotlight` hook. Skip entirely on touch and reduced motion.
- **`<SectionHeader title count? action?>`**: card title (display, 600), an optional small **count chip** (accent-soft background, accent text, pill) such as "4 events" or "2/5", and an optional text link action aligned to the end.

### 4.2 Controls
- **`<Button variant="primary|secondary|ghost|danger">`**: height 42px, radius 14px, weight 700. **Primary** is the one place for the accent gradient (`--nz-accent-primary` to `--nz-accent-secondary`, 135deg) with `--nz-glow-accent` shadow, and a **shimmer sweep** (a diagonal white highlight crossing every about 4.5s with an initial 1.5s delay; transform only). Hover lifts 2px. Active scales .98. Secondary is surface + border; ghost is transparent.
- **`<IconButton>`**: 42x42, radius 14, surface + border, hover lifts 2px and brightens the icon; optional notification dot (coral, with a surface-colored ring).
- **`<SegmentedTabs>`**: pill track on `--nz-bg-elevated`; the selected segment is a raised surface pill that **slides** to the new position (reuse the existing `useSlidingIndicator` hook). This styles the existing contextual sub-tabs under each hub.
- **`<Checkbox round>`**: 24–28px circle, 2px border; checked fills `--nz-mint` with a white check and a **pop** (scale 1 to 1.25 to 1 over 350ms). Checked task titles get a line-through and muted color.
- **`<Switch>`, `<Select>`, `<Input>`, `<Textarea>`, `<Slider>`, `<DatePicker/TimePicker>` wrappers**: radius 14, `--nz-bg-elevated` fill, 1px subtle border, focus ring 2px `--nz-accent-primary` with 2px offset, label above in small/500, helper and error text below (error uses coral and an icon, never color alone).
- **`<Chip>`**: pill, 12.5px/600, translucent background. **`<PriorityBadge>`** uses tinted pills: urgent/high = coral, normal = sun, low = mint (text color must pass AA on the tint).

### 4.3 Data display
- **`<StatTile icon tone value label hint sparkline?>`**: radius 20, padding 16, surface + subtle border. Top row: a 26px rounded-square icon badge tinted by `tone` plus the label. Value in display 28px `tabular-nums`. A small `hint` line beneath. An optional **`<Sparkline>`** (62x24 SVG polyline, 2px round-capped stroke in the tone color) sits at the top-end corner, and a faint blurred tone-colored circle glows at the bottom-end corner. Values **count up** from 0 over about 900ms (`easeOutCubic`) the first time the tile mounts only (never on every re-render). Sparkline data comes from real history; omit the sparkline when there are fewer than 3 data points.
- **`<ProgressBar>`**: 8px pill track on elevated; fill uses a two-color gradient (tone to lighter tone) and animates width over 1.2s `cubic-bezier(.2,.8,.2,1)`. Fills from the **start** side (works in RTL).
- **`<ProgressRing size value>`**: SVG circle, 10px stroke (3px for the small avatar ring), round caps, accent-to-sun gradient stroke, rotated -90deg, `stroke-dashoffset` transition 1.2s. Center slot for text.
- **`<TimelineItem time title meta color state="past|now|upcoming" progress?>`**: a 3-column row (time, rail, event). The rail is a 2px line with a 12px node. Event body: tinted background (9% of the event color) with a 4px colored inline-start border. The **"now"** item is a filled accent gradient card with white text, an optional progress bar of time remaining, and its node **pulses** (an expanding ring, 2s loop). Colors come from category or priority.
- **`<HabitRow>`**: 38px rounded icon tile, name, a 7-dot week strip (8px rounded squares; completed dots are mint and animate in with a stagger of about 70ms each on first mount), and a round checkbox at the end.
- **`<TaskRow>`**: round checkbox, title + secondary line (due/time), `PriorityBadge` at the end. Hover reveals quick actions (edit, postpone) with a fade.
- **`<MiniCalendar>`**: 7-column grid, 34px cells, radius 11. Today is an accent gradient square with glow; days with scheduled tasks/deadlines get a 4px coral dot; out-of-month days are faded. Week start, weekday labels, and month name come from `date-fns` locales + the planner setting. Clicking a day navigates to that day in the Schedule hub.
- **`<AnalyticsChart>`** (Recharts wrapper): styled only by tokens. Bars have 10px top radius; the current period is an accent gradient with glow; others are `--nz-bg-elevated` and tint toward accent on hover; value tooltip appears on hover/focus. A dashed **goal line** in `--nz-sun` with a small pill label when the user has a target. Axes reverse in RTL.
- **`<EmptyState icon title description action>`**: dashed 1px border in a rounded-18 container with a soft tinted icon bubble, one short sentence that says what to do next, and one primary or secondary action. Use it everywhere the app is empty (never a bare "No data").
- **`<Skeleton>`**: shimmer on elevated surface for loading states.
- **Overlays:** `Modal`, `Drawer` (Notification Center), `Popover`, `Toast`, `CommandPalette` all use `--nz-bg-surface`, radius 24, `--nz-shadow-pop`, a blurred scrim, and enter with a 250–300ms scale/translate + fade (`cubic-bezier(.2,.9,.3,1.2)`, slight overshoot). Focus is trapped in modals/drawers, Esc closes, and focus returns to the trigger.

### 4.4 Where gradients are allowed (and nowhere else)
1. Dashboard hero scene.
2. Primary button.
3. Active dock tab and the "now" timeline card.
4. Progress bar / ring fills.
5. The quote card (saffron).
6. Avatar face and the streak pill (when those exist).

---

## 5. App shell (`AppShell`, header, dock)

### 5.1 Page frame
- Content container: `max-width: 1640px; margin-inline: auto; padding: 22px 28px` (16px on mobile) and **bottom padding at least 130px** so the dock never covers content. Cards stretch; no wasted side gutters on wide screens. On screens at least 1181px wide, pages that benefit from it use a **two-column layout**: main column (`minmax(0,1fr)`) + a right rail (340px, `position: sticky; top: 20px`). Below 1181px the rail moves under the main content as a 2-column grid, and 1 column below 700px.

### 5.2 Header (keep behavior, restyle)
Order (start to end): brand (logo mark + "Nazmli" wordmark with Arabic "نظّملي" subtitle; hide the subtitle under 820px), `Ctrl+K` search pill (hidden under 820px), then a tools cluster at the end: streak pill (**only when gamification/streaks exist**), language button, theme toggle, notifications bell (coral dot when unread; the bell **wiggles** briefly every about 7s while unread exist), and the `+ Add` primary button (label hides under 820px, leaving an icon). Brand mark: 38px rounded square with one corner tighter (radius `12 12 12 4`), accent gradient, glow, with the letter ن. It is not sticky-blurred unless the existing implementation already is; if sticky, use a blurred translucent surface with a subtle bottom border.

### 5.3 Floating dock
A centered, fixed pill (`bottom: 20px`, safe-area aware with `env(safe-area-inset-bottom)`), padding 7px, radius 30, translucent surface (about 80%) with `backdrop-filter: blur(24px) saturate(1.5)`, subtle border, and `--nz-shadow-pop`. Contents from start to end:
1. **Profile avatar** (section 5.4).
2. A thin divider.
3. The 5 hubs: Today, Schedule, Work, Focus & Habits, Progress.
4. A thin divider.
5. A circular **quick-focus orb** (48px, warm sun radial gradient, `--nz-on-sun` play icon, with a soft expanding ripple ring every about 2.6s). It starts the Pomodoro (or opens the focus start sheet if a task must be chosen). Add an `aria-label` and a tooltip.

Tab behavior: each tab is 48px tall, min-width 48, radius 23. **Only the active tab shows its label**; inactive tabs are icon-only with a tooltip/`title`. When a tab becomes active, its label expands (`max-width` 0 to about 130px with `cubic-bezier(.3,.9,.3,1)`, 400ms), it takes the accent gradient with white text and a soft glow, and its icon does a small **bob** (translateY -6px and scale 1.18, 550ms). Inactive tabs lift 4px on hover. On first load the whole dock **slides up from 90px below with a fade** (800ms, slight overshoot, 250ms delay); this is the single orchestrated entrance of the page. At 480px and below: tab min-width 38, padding 0 9px, height 44, avatar and orb 42px, hide the dividers, and clamp the active label (`max-width` about 76px with ellipsis) so the dock never overflows a 360px screen. Use `<nav aria-label>` with `aria-current="page"` on the active hub; arrow-key navigation between tabs is a plus.

### 5.4 Profile button + popover (in the dock)
- A 48px circular button: a 36px gradient face (warm coral-to-rose) with a **user icon** (`AppIcon`), wrapped in a thin **progress ring** showing today's completion (real: completed tasks / planned tasks; full ring animation on mount with a 600ms delay) and a small mint **status dot** at the bottom-end. No cartoon avatar, character, or game persona (forbidden by the guide). Optional: if the user sets a display name, show the initial letter instead of the icon.
- Clicking opens a **popover above the dock**: 264px wide, radius 24, surface, `--nz-shadow-pop`, a small rotated square caret pointing at the avatar, `transform-origin: bottom start`, enters with scale .94 to 1 and translateY 12px to 0 (300ms overshoot). Contents: the display name (editable inline; if empty show a "Add your name" prompt), a subline, a divider, then items: **Profile/Settings**, **Language** (EN/AR toggle), **Theme** (light/dark toggle), **Back up data** (links to the backup feature once Milestone 1B ships; hide it until then). There is **no sign-out** because the app has no accounts. Do not render the mockup's "Level 7 / XP bar" until Phase 2 exists; when it does, add the level + XP bar at the top of the popover.
- Behavior: click toggles, outside click and Esc close, focus moves into the popover on open and returns to the button on close, `aria-expanded`, `aria-haspopup="menu"`, menu items are real buttons with arrow-key navigation.
- Add `displayName?: string` to `UserSettings` (with a Dexie-safe default and a Zod schema update, no schema version bump needed if the store is a settings blob; otherwise add the migration properly).

---

## 6. Dashboard (`features/dashboard`)

Layout: page header (greeting + date line), then the two-column layout from 5.1. **Main column:**

1. **Hero + stats row** (`grid-template-columns: 1.6fr 1fr`, gap 20px):
   - **Hero scene card** (min-height 360px, radius 24, `overflow: hidden`, white text). Stack from back to front: a vertical sky gradient (`--nz-hero-sky-*`); 12–20 tiny **stars** that twinkle (opacity 1 to .15, 3.6s, staggered); two blurred, semi-transparent **clouds** drifting horizontally (60s and 85s linear loops); an occasional **shooting star** (a 90px fading line crossing diagonally once every 10s); a dashed **sun arc** (a quadratic curve across the card) with a solid "elapsed" stroke drawn over it; the **sun** (30px radial gradient orb with a double glow that pulses over 4s) positioned along the arc according to the current local time; and a two-layer **skyline silhouette** at the bottom (back layer = translucent violet, front layer = deep indigo; domes and minarets as an SVG, `preserveAspectRatio="xMidYMax slice"`, bottom-anchored). Content on top: a live chip ("Live" with a pulsing mint dot + the city or "Local time"), a chip with the day-elapsed percent, the **large clock** (display font, tabular nums, small AM/PM), and a row of summary chips (next event, free time today, focus goal).
   - Sun position: map 06:00 to 18:00 across the arc (clamp outside that range; at night show a pale moon instead of the sun and brighter stars). The arc's start is the **inline-start** side, so in RTL the sun travels from right to left. Update every 30s. Use real data for next event, free time (from the planner's availability minus scheduled tasks), and focus goal (from Pomodoro settings). Hide any chip whose data does not exist yet.
   - **Stats grid** (2x2): Completed today (`done/planned`), Remaining (with how many are due today), Focus today (minutes + session count), Habits (`done/total`). Each is a `<StatTile>` with a distinct tone (mint, primary, sun, coral). Empty state numbers show `0` with a helpful hint line, not blank.
2. **Three-up row** (`1.3fr 1fr 1fr`; between 1181 and 1520px wide use two columns with the first card spanning the full row):
   - **Your day** timeline: today's scheduled tasks as `<TimelineItem>`s, the current one highlighted as "now" with time-remaining progress. Empty state: "Nothing scheduled today" + a "Plan my day" action (links to the planner/schedule).
   - **Habits** card with `<HabitRow>`s for today; checking one writes through `HabitService` (existing). Count chip shows `done/total`. Empty state links to create a habit.
   - **Focus** card: `<ProgressRing>` at 150px showing the next Pomodoro length (or the running session), `Start focus` primary-dark button. If a session is running show the live countdown (timestamp-based, as in the architecture notes).
3. **Bottom row** (`1.5fr 1fr`): **Weekly focus** `<AnalyticsChart>` bars (this week, today highlighted, hover tooltip, optional goal line, total + delta vs last week in the header) and **Tasks** card with the next incomplete tasks (`<TaskRow>`), a count chip like "4 left", and a "View all" link to Work.

**Right rail:**
- `<MiniCalendar>` (real events).
- **Weekly goals** progress bars: render only when the Goals module (Phase 4) exists; until then omit the card.
- **Quote card** (saffron gradient, large quote glyph watermark at the corner): one short line from a **bundled EN/AR list** (no network), chosen deterministically from the day of year. Both languages rendered (the Arabic line smaller beneath).
- **Coming up**: the next 3 deadlines/scheduled days as date tiles (day number + weekday on a tinted rounded square) + title + meta.
- When Phase 2/4 ship, extra widgets (Level/XP, Challenges, Goals) must use the same card/tile language: do not invent new styles.

Greeting: "Good morning/afternoon/evening" (+ `, {displayName}` if set) in the page title, with the Arabic equivalent shown as a lighter secondary line only when the UI language is English (and vice versa is unnecessary). Use i18n keys keyed by time of day.

---

## 7. Every other page (apply the same system)

All pages use one **`<PageLayout>`**: `PageHeader` (title in display font + one-sentence description in secondary text; page actions aligned to the end), then the hub's contextual `<SegmentedTabs>`, then content in `<Card>`s with varied tints, then (when useful) the right rail. Page transitions reuse the existing `.nz-view-enter` (short fade/translate; no per-card entrance stagger).

- **Schedule hub (Calendar/Planner):** Day/Week/Month/Agenda views sit in a `<Card>` with a toolbar (prev/next with flipping chevrons, "Today" button, view switcher as `<SegmentedTabs>`). Time grid: hairline rows, hour labels in muted text, the **current-time line** is a coral 2px line with a dot, today's column has a faint accent-soft background. Events are rounded-12 blocks with the tinted background + 4px inline-start border in the category/priority color; overlaps are shown with conflict styling (coral outline + an icon) once conflict detection exists. Month cells have the same "today" gradient square and event dots as `<MiniCalendar>`. Drag-and-move gets a lifted shadow and a ghost placeholder.
- **Work hub (Tasks, later Goals/Notes):** toolbar card (search, filter `<Chip>`s for Incomplete/Completed/Archived, sort `<Select>`, density toggle). Task list = `<TaskRow>`s grouped by day/priority with sticky small group headers and counts. Task detail/edit opens in a `<Drawer>` (inline-end side). Quick-add NL input shows **parse preview chips** (duration, priority, date, time) updating live as the user types. Category/tag pills use tinted chips from tokens (user-chosen colors map to a fixed set of token-based tints).
- **Focus & Habits hub:** Focus page = a centered large `<ProgressRing>` timer (about 280px) with the remaining time in display font, mode chips (Focus/Short break/Long break), linked-task selector, Start/Pause/Reset buttons, and a session-history card. In distraction-free mode, the shell chrome fades out and only the ring and controls remain. Habits page = list of `<HabitRow>`s grouped by named list, a weekly completion grid (rounded squares, mint when done), current/best streak tiles using `<StatTile>`, and a **non-punitive** consistency rate (no red, no shame copy).
- **Progress hub:** report cards using `<StatTile>`s on top, `<AnalyticsChart>`s below in tinted cards, a period switcher (Daily/Weekly/Monthly) as `<SegmentedTabs>`, and neutral, encouraging insight sentences (never judgmental).
- **Settings (header trigger):** one scrollable page of `<Card>` sections (Appearance, Language, Planner, Pomodoro, Accessibility, Data) with a left-aligned section index on wide screens. Controls use the form primitives above. Appearance shows the theme/mode toggle and text-size control with a **live preview card**. Accessibility includes the explicit Reduced Motion switch. Keep existing persisted behavior.
- **Placeholder sections (features not built yet):** do **not** leave bare text. Use `<EmptyState>` inside a tinted `<Card>` with an icon, a short honest line ("Goals are coming in a later update" in friendly wording, in both languages), and no fake controls.
- **Global overlays:** Notification Center (drawer, grouped by day, unread dot, clear-all), Add modal (tabs: Task / Habit / Quick add), and the `Ctrl+K` command palette (large rounded input, grouped results with icons and keyboard-hint keycaps, highlighted row in accent-soft).
- **Loading/Error/Empty:** every data view must have all three states in this visual language.

---

## 8. Motion system

| Effect | Where | Spec |
|---|---|---|
| Dock entrance | page load | 800ms, translateY(90px) to 0 + fade, overshoot ease, 250ms delay |
| Active-tab expand + icon bob | dock | 400ms `cubic-bezier(.3,.9,.3,1)`; bob 550ms |
| Count-up | StatTile | 900ms easeOutCubic, **first mount only** |
| Fills | ProgressBar / Ring / chart bars | 1.2s `cubic-bezier(.2,.8,.2,1)` from 0 on first mount |
| Habit dots | HabitRow | scale-in, 70ms stagger, once |
| Checkbox pop | Checkbox | 350ms scale 1 to 1.25 to 1 |
| Card hover + spotlight | Card | lift 3px/300ms + cursor spotlight (pointer devices only) |
| Popover/modal/drawer | overlays | 250–300ms scale/translate + fade, slight overshoot |
| Button shimmer | primary button | one sweep every ~4.5s |
| Bell wiggle | header | brief rotation burst every ~7s **only while unread exist** |
| "Now" node pulse | timeline | expanding ring, 2s loop |
| Hero ambience | dashboard hero | star twinkle 3.6s, clouds 60/85s, shooting star 10s, sun glow 4s |
| Aurora drift | background | ~28s alternate, transform only |
| Orb ripple | dock orb | 2.6s loop |

Rules: animate **only `transform` and `opacity`** (plus `stroke-dashoffset` and `box-shadow` where specified); never animate layout properties. Do not add entrance animations to every card (the dock entrance is the single page-load moment). Pause all looping/ambient animations when `document.hidden`. **Reduced motion** (OS setting or the in-app toggle, e.g. `[data-motion="reduced"]`) disables every looping and decorative animation (aurora, clouds, stars, shooting star, shimmer, ripple, wiggle, pulse, spotlight, count-up) and shortens remaining transitions to about 0–100ms, while keeping state changes understandable. Provide one shared `useReducedMotion()` hook and use it in all JS-driven animations.

---

## 9. RTL and bilingual details

- Mirror layout automatically via logical properties; verify the dock order, the hero arc direction (sunrise on the right in RTL), calendar column order, chart axes, progress fills (start to end), sliding indicators, and popover caret/origin.
- Flip directional icons with a shared `.rtl-flip` utility, but **do not** flip non-directional icons (clock, check, play, flame).
- Arabic type: IBM Plex Sans Arabic first, no negative letter-spacing, slightly larger line-height (about 1.65 body, 1.3 headings), and no all-caps or italic styling. Mixed Arabic/English strings (task titles) use `<bdi>` or `unicode-bidi: plaintext`.
- Numbers, dates, and times use `Intl`/`date-fns` with the active locale, respecting the user's digit preference setting if one exists. Keep `tabular-nums`.
- Brand display: "Nazmli" with the Arabic wordmark "نظّملي" is always shown as the brand lockup, in both languages.

---

## 10. Responsive behavior

- 1181px and above: main column + sticky right rail.
- 821–1180px: single column; the rail becomes a 2-column grid below the main content; the three-up row becomes two columns (first card spans both) or one.
- 820px and below: hide the search pill and the brand subtitle, the Add button is icon-only, grids go to one column, stats stay 2x2 (until 360px), the hero clock scales down, and padding is 16px.
- Verify at 1920, 1440, 1280, 1024, 768, 390, and 360px widths. No horizontal page scroll at any width; wide tables/timelines scroll inside their own container.

---

## 11. Performance and quality bar

- Aurora/hero use compositor-friendly properties only. `backdrop-filter` is used on cards, dock, and popovers; keep the number of simultaneously blurred large areas reasonable and provide a `@supports not (backdrop-filter: …)` fallback to a more opaque surface.
- No layout shift when fonts load (`font-display: swap` and size-matched fallbacks).
- Components are memoized where lists render (TaskRow, HabitRow); the clock/hero updates must not re-render the whole dashboard (isolate the ticking state in the hero component).
- Keep strict TypeScript, ESLint clean, and tests passing.

---

## 12. Suggested work order

1. **Foundation:** add the fonts, rewrite `tokens.css` (light + dark + new tokens), set font/type-scale tokens, add the `:lang(ar)` letter-spacing rule, add the hex-color lint check.
2. **Primitives + Design Gallery:** build everything in section 4 and verify in all four combinations (light/dark x LTR/RTL) plus reduced motion.
3. **Shell:** `AmbientBackground`, header restyle, floating dock with profile avatar + popover + orb, sub-tabs styling, `PageLayout`.
4. **Dashboard:** build the hero scene and all widgets bound to real services, with proper empty states.
5. **Remaining pages:** apply `PageLayout`, cards, tints, empty states, and toolbars to every existing section and placeholder. Settings last.
6. **QA:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`; add Vitest/RTL tests for the new primitives' behavior (profile popover open/close/Esc/focus return, dock active state, StatTile count-up runs once, reduced-motion disables ambient animation); capture screenshots at the widths in section 10 in EN-light, EN-dark, AR-light, AR-dark.
7. **Docs:** add a dated entry to `PROGRESS.md` ("Visual redesign: design system v2") and note any deviations or contrast adjustments you made.

## 13. Definition of done

- Dashboard and every page visibly share one design language and match the reference mockup's look in light and dark, EN and AR.
- Zero hex colors or literal user-facing strings outside token/i18n files; zero Google Fonts requests; works fully offline.
- No fake data anywhere; unbuilt features show honest empty states.
- AA contrast verified on all text and controls; keyboard-only use works end to end; both reduced-motion paths verified.
- No regressions: existing tests pass, build succeeds, persistence and language/theme switching still work.
