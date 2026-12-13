# NAZMLI — Complete Product & Development Guide

## 1. Project Overview

**Product name:** Nazmli (نظّملي)

**Product category:** Personal productivity, task management, time management, habit tracking, and focus application.

**Platform:** Web application designed primarily for desktop use, with responsive support for tablets and mobile devices. It should also be suitable for packaging as a standalone Windows desktop application.

### Product Vision

Nazmli is an all-in-one personal productivity application designed to help people organize their responsibilities, manage their time, build consistent habits, maintain focus, and make meaningful progress toward their goals.

Its main purpose is to make productivity easier to understand, easier to maintain, and more enjoyable.

Nazmli should combine practical productivity tools with an engaging progression and rewards system.

Unlike traditional productivity applications that focus almost entirely on task lists, Nazmli should offer an integrated experience where planning, execution, personal development, and motivation work together.

The application should feel like a polished productivity product with subtle game-inspired elements, not a video game with a planner attached.

### Core Principles

1. **Practicality:** Every feature should solve a real productivity problem.
2. **Simplicity:** The interface should remain clean and easy to navigate, even with many features.
3. **Flexibility:** Users should be able to adapt the application to their schedules and preferences.
4. **Motivation:** Progress should feel visible and rewarding.
5. **Personalization:** Users should gradually unlock more ways to customize their experience.
6. **Healthy productivity:** The application should encourage consistency without creating guilt, pressure, or unhealthy competition.
7. **Integration:** Features should communicate with one another instead of behaving like unrelated tools.

---

# 2. Main Application Structure

The application should be organized into clearly defined sections.

Suggested primary navigation:

- Dashboard
- Planner
- Tasks
- Calendar
- Habits
- Focus / Pomodoro
- Goals
- Rewards
- Analytics
- Settings

The navigation should remain intuitive and avoid overcrowding the interface. Related features may be grouped where appropriate.

## 3. Dashboard

The dashboard should provide a useful overview of the user's day.

It should be the main landing page after opening the application.

### Main components

- Today's date and a personalized greeting.
- Today's planned tasks.
- Completed and remaining tasks.
- Daily progress indicator.
- Upcoming tasks and deadlines.
- Habit completion overview.
- Focus sessions completed today.
- Current level and XP progress.
- Active challenges.
- Weekly progress summary.
- Quick actions to add tasks, start a focus session, or record a habit.

### Daily Overview

The user should immediately understand:

- What needs to be done today?
- What is the next task?
- How much of today's plan has been completed?
- Are there any upcoming deadlines?
- How much progress has been made?

The dashboard should be customizable so users can choose which widgets are visible and how they are arranged.

---

# 4. Task Management

Task management is one of Nazmli's fundamental features.

Users should be able to create, organize, edit, schedule, postpone, complete, and delete tasks.

### Task properties

Each task should support:

- Task name.
- Description or notes.
- Estimated duration.
- Priority level: low, normal, high, urgent.
- Scheduled date.
- Preferred start time (optional).
- Deadline (optional).
- Category or tag.
- Completion status.
- Subtasks and checklists.
- Recurrence settings.
- Optional reminders.

### Task Organization

Users should be able to:

- Create and manage categories.
- Add custom tags.
- Search and filter tasks.
- Sort by priority, date, duration, or creation date.
- View completed and incomplete tasks.
- Quickly edit task details.
- Postpone tasks.
- Split large tasks into smaller tasks.
- Create subtasks and checklists.
- Archive completed tasks.

### Recurring Tasks

Support recurring tasks with options such as:

- Every day.
- Selected days of the week.
- Every week.
- Every month.
- Custom intervals.

Recurring tasks should generate their next occurrence automatically without duplicating or losing previous completion records.

### Task Splitting

Allow users to divide large tasks into smaller, manageable steps.

For example:

"Study the history chapter" could be divided into:

- Read the chapter.
- Review important concepts.
- Memorize key dates.
- Solve practice questions.

The application should preserve the relationship between the parent task and its subtasks.

---

# 5. Intelligent Planner

The planner should be one of Nazmli's most distinctive features.

Its purpose is to automatically organize tasks into the user's available time.

### Scheduling Preferences

Users should be able to configure:

- Available starting time.
- Available ending time.
- Available days of the week.
- Preferred task start times.
- Break duration between tasks.
- Optional unavailable periods.
- Scheduling preferences.

### Automatic Scheduling

The planner should:

1. Read the user's incomplete tasks.
2. Consider their estimated durations.
3. Consider priorities and deadlines.
4. Check the user's availability.
5. Identify available time slots.
6. Place tasks into suitable slots.
7. Display the resulting schedule in an understandable format.

The system should avoid scheduling tasks outside available hours or placing tasks on unavailable days.

When a task cannot be scheduled, the application should explain why rather than silently ignoring it.

### Natural-Language Task Assistant

Provide an assistant that allows users to enter tasks in ordinary language.

Examples:

- "Study mathematics for two hours tomorrow."
- "I have a dentist appointment Friday at 5 PM."
- "Finish the assignment before Sunday."
- "Study history for one hour, high priority."

The assistant should identify relevant information, including:

- Task name.
- Duration.
- Priority.
- Date.
- Deadline.
- Preferred time.

It should then create the task and schedule it where possible.

The assistant should support Arabic and English.

### Assistant Improvements

The assistant should eventually understand more than task creation.

Users should be able to:

- Add tasks.
- Edit existing tasks.
- Delete tasks.
- Mark tasks as completed.
- Postpone tasks.
- Change priorities.
- Reschedule tasks.
- Ask what they should work on next.
- Ask for a summary of their schedule.
- Request adjustments to their daily plan.
- Turn broad goals into smaller actionable tasks.

It should understand context and ask for clarification when a request is ambiguous.

If AI integration is used, it should be implemented through a replaceable service layer so the application is not permanently dependent on one model provider.

### Smart Rescheduling

One of the most important advanced planner features.

If a user misses a scheduled task or does not finish it, the planner should help find another suitable time.

It should:

- Identify missed or unfinished tasks.
- Preserve their priority and deadline.
- Check remaining available time.
- Find suitable replacement slots.
- Avoid creating scheduling conflicts.
- Let users approve suggested changes.

The planner should not automatically rearrange an entire schedule without explaining what changed.

### Conflict Detection

Detect situations such as:

- Two tasks scheduled simultaneously.
- A task extending beyond available hours.
- Insufficient time before a deadline.
- An unrealistic daily workload.

Offer practical alternatives.

### Task Duration Recommendations

The planner may eventually suggest more realistic task durations based on previous estimates and actual completion times.

### Energy-Aware Scheduling

An advanced option allowing users to identify when they generally feel most productive.

The planner can then prioritize demanding tasks during those periods and leave lighter tasks for less productive periods.

This should remain optional.

---

# 6. Calendar and Weekly Timetable

Provide calendar views that make schedules easier to understand.

### Calendar views

- Monthly calendar.
- Weekly calendar.
- Daily schedule.
- Agenda/list view.

### Features

- Display scheduled tasks.
- Display deadlines.
- View completed tasks.
- Move tasks between dates.
- Edit scheduled times.
- Navigate between months and weeks.
- Quickly jump to today.
- Highlight scheduling conflicts.

### Weekly Timetable

Provide a structured weekly view showing the user's planned activities across the days of the week.

### Calendar Integration

Advanced functionality:

- Import events from external calendars.
- Export Nazmli schedules.
- Integrate with Google Calendar where supported.
- Detect conflicts with external calendar events.

Calendar integration should be optional.

---

# 7. Habits

The habit tracker should help users establish and maintain routines.

### Features

- Create custom habits.
- Organize habits into named lists.
- Mark habits as completed each day.
- View weekly completion history.
- Display current streaks.
- Display habit completion statistics.
- Edit and delete habits.
- View historical progress.

### Habit Organization

Users should be able to create different lists for different areas of their lives.

Examples:

- Health.
- Studying.
- Personal development.
- Daily routines.

### Habit Insights

Show useful information such as:

- Current streak.
- Best streak.
- Completion rate.
- Weekly consistency.
- Historical progress.

Avoid making missed days feel like failure. Streaks should be informative, not punitive.

---

# 8. Focus and Pomodoro Timer

Provide a customizable focus timer that integrates with task management.

### Timer Modes

- Focus session.
- Short break.
- Long break.

### Customization

Allow users to configure:

- Focus duration.
- Short break duration.
- Long break duration.
- Number of focus sessions before a long break.
- Sound notifications.

### Functionality

- Start.
- Pause.
- Resume.
- Reset.
- Switch between modes.
- Select the task being worked on.
- Display the current session.
- Track completed focus sessions.

### Integration

Completing a focus session should contribute to productivity statistics and the rewards system.

The application should distinguish between focus sessions completed and tasks completed. Finishing a timer does not necessarily mean the associated task is finished.

### Additional Focus Features

Potential enhancements:

- Distraction-free focus interface.
- Full-screen timer.
- Optional ambient sounds.
- Focus history.
- Daily and weekly focus statistics.
- Keyboard shortcuts.

---

# 9. Goals and Milestones

Introduce a goal-management system that connects everyday tasks with longer-term objectives.

Users should be able to create goals such as:

- Finish a course.
- Complete a project.
- Learn a new skill.
- Prepare for an examination.
- Read a book.

### Goal properties

- Goal title.
- Description.
- Target date.
- Progress percentage.
- Related tasks.
- Milestones.
- Completion status.

Users should be able to divide large goals into milestones and connect tasks to those milestones.

The dashboard should display active goals and their progress.

Completing milestones can award XP and special achievements.

---

# 10. Gamification and Rewards

## Overall Direction

Nazmli should include a lightweight game-inspired progression system.

The purpose is to make productivity more engaging by rewarding genuine progress and giving users more opportunities to personalize their application.

**The main rewards should be unlockable themes and customization options for the application itself.**

Do not introduce virtual gardens, islands, rooms, player characters, or a separate virtual world.

Do not turn the application into a full-fledged game.

The gamification system should complement the productivity experience rather than dominate it.

## 10.1 Experience Points (XP)

Users earn XP by completing meaningful activities.

Possible XP sources:

- Completing tasks.
- Completing subtasks.
- Completing focus sessions.
- Maintaining habits.
- Reaching milestones.
- Completing daily challenges.
- Completing weekly challenges.
- Reaching personal goals.

The reward system should account for task difficulty, estimated duration, and meaningful effort where appropriate.

Avoid rewarding meaningless activity such as creating hundreds of trivial tasks.

XP should contribute to the user's overall level.

## 10.2 Levels

Introduce a level progression system.

Each user should have:

- Current level.
- Current XP.
- XP required for the next level.
- Overall progression history.

Leveling up should feel rewarding and may unlock:

- Themes.
- Customization items.
- Special badges.
- Exclusive visual elements.

Progression requirements should increase gradually and remain achievable.

## 10.3 Coins or Reward Currency

Introduce a separate currency used to unlock regular customization items.

Users earn coins through productive activities and challenges.

Coins can be spent in the Rewards Shop.

Keep XP and coins separate:

- XP determines level progression.
- Coins purchase eligible items.

Avoid making the economy unnecessarily complicated.

## 10.4 Achievements

Create achievements for meaningful milestones.

Examples:

- Complete the first 10 tasks.
- Complete 10 focus sessions.
- Maintain a habit for seven days.
- Complete a weekly plan.
- Reach a personal goal.
- Complete a certain number of high-priority tasks.
- Maintain consistent progress over time.

Each achievement should include:

- Name.
- Description.
- Unlock condition.
- Reward.
- Progress indicator, where applicable.

Achievements may grant XP, coins, or exclusive customization items.

## 10.5 Rewards Shop

Create a dedicated shop where users can browse and unlock customization items.

### Main reward categories

**Themes**

Entire application appearance presets, including:

- Dark themes.
- Light themes.
- Nature-inspired themes.
- Minimalist themes.
- Seasonal themes.
- Colorful themes.
- Elegant and professional themes.

Themes should affect the visual appearance of the entire application, not merely change the background.

**Color palettes**

Unlock additional accent colors and coordinated color schemes.

**Backgrounds**

Allow users to unlock and apply different application backgrounds.

**Typography**

Offer additional font options and typography styles where technically appropriate.

**Icons**

Unlock alternative icons and visual styles.

**Interface customization**

Potential items include:

- Button styles.
- Calendar appearances.
- Timer appearances.
- Dashboard layouts.
- Progress bar styles.
- Decorative interface elements.

**Sounds**

Unlock additional timer sounds, notification sounds, and other optional sound effects.

### Item Properties

Each item should have:

- Name.
- Preview.
- Description.
- Category.
- Rarity, if applicable.
- Unlock method.
- Coin price or achievement requirement.
- Ownership status.
- Equipped status.

Users should be able to preview themes and customization items before applying them.

## 10.6 Rarity and Exclusive Rewards

Some rewards may have different rarity levels:

- Common.
- Uncommon.
- Rare.
- Epic.
- Legendary.

Rarity should reflect exclusivity or special achievement requirements, not introduce gambling mechanics.

Special items may be tied to:

- Level milestones.
- Difficult achievements.
- Seasonal events.
- Long-term goals.

## 10.7 Daily and Weekly Challenges

Introduce optional challenges that provide additional opportunities to earn XP, coins, and achievements.

Examples:

- Complete three planned tasks today.
- Finish two focus sessions.
- Make progress on an active goal.
- Complete a weekly habit target.
- Finish a task that has been postponed.
- Complete a weekly review.

Challenges should adapt to the user's actual schedule and workload.

They should not require unrealistic amounts of activity.

## 10.8 Personal Rewards

Allow users to create their own real-life rewards.

Examples:

- Watch an episode of a favorite show.
- Enjoy a gaming session.
- Buy something they have wanted.
- Spend time on a favorite activity.

Users define:

- Reward name.
- Description.
- Point cost.
- Optional category.

Users can redeem accumulated reward points when they choose.

Personal rewards should remain optional and separate from the cosmetic Rewards Shop.

## 10.9 Healthy Gamification Rules

These rules are essential:

- Never remove XP because a user misses a day.
- Never punish users for postponing tasks.
- Never make basic productivity functionality dependent on leveling up.
- Never force users to complete unnecessary tasks for rewards.
- Never encourage excessive work or unhealthy schedules.
- Do not make daily login streaks the main source of progression.
- Reward consistency and meaningful effort rather than raw activity.
- Allow users to disable distracting game-related notifications.
- Make rewards motivating, not stressful.

## 10.10 Reward Notifications and Celebrations

When users unlock something, show a satisfying but restrained celebration.

Examples:

- Level-up notification.
- Achievement unlocked.
- New theme available.
- Challenge completed.
- New customization item earned.

Animations and sound effects should be subtle, polished, and optional.

---

# 11. Analytics and Productivity Insights

Provide useful statistics that help users understand their productivity patterns.

### Daily Statistics

- Tasks completed.
- Tasks remaining.
- Planned versus completed time.
- Focus sessions completed.
- Habits completed.
- Goal progress.

### Weekly Reports

- Tasks completed during the week.
- Completion rate.
- Focus time.
- Habit consistency.
- Most productive days.
- Postponed tasks.
- Goal progress.

### Monthly Reports

Provide a broader overview of productivity patterns and progress over time.

### Additional Analytics

- Estimated versus actual task duration.
- Task completion trends.
- Priority distribution.
- Habit consistency over time.
- Focus session trends.
- Long-term goal progress.

Present information through clean charts and readable summaries.

Analytics should be informative rather than judgmental.

---

# 12. Notifications and Reminders

Provide a centralized notification system.

### Task Reminders

- Notify users when a scheduled task is about to start.
- Support configurable reminder timing.
- Allow different notification sounds.
- Allow users to configure sound duration or disable sounds.

### Other Notifications

- Upcoming deadlines.
- Habit reminders.
- Challenge updates.
- Achievement unlocks.
- Level progression.
- Weekly summaries.

### Notification Center

Provide an in-app notification center where users can:

- View previous notifications.
- Mark notifications as read.
- Clear notifications.
- Configure notification preferences.

Avoid excessive notifications.

---

# 13. Notes and Personal Organization

Add a lightweight notes feature.

Users should be able to:

- Create notes.
- Edit notes.
- Delete notes.
- Organize notes using categories or tags.
- Connect notes to tasks or goals.
- Search notes.

The notes system should complement task management rather than become a complicated document editor.

---

# 14. Search and Filtering

Provide global or section-specific search.

Users should be able to search for:

- Tasks.
- Habits.
- Goals.
- Notes.
- Categories.
- Tags.

Useful filters include:

- Completion status.
- Priority.
- Date.
- Category.
- Deadline.
- Associated goal.

Search should be fast and predictable.

---

# 15. Personalization and Settings

Nazmli should offer extensive customization while keeping the settings interface organized.

### Appearance

- Light mode.
- Dark mode.
- Custom themes.
- Custom background colors.
- Custom accent colors.
- Text size.
- Font selection.
- Interface customization.
- Theme previews.

### Language

Support at least:

- Arabic.
- English.

Arabic support must include proper right-to-left layout, alignment, typography, and date presentation.

Language switching should update the entire interface consistently.

### Notifications

- Enable or disable reminders.
- Select notification sounds.
- Configure reminder timing.
- Configure sound duration.
- Manage achievement sounds.
- Configure challenge notifications.

### Planner Preferences

- Available hours.
- Available days.
- Break duration.
- Scheduling preferences.
- Preferred work periods.

### Pomodoro Preferences

- Focus duration.
- Short break duration.
- Long break duration.
- Long-break frequency.

### Accessibility

- Adjustable text size.
- Clear visual hierarchy.
- Sufficient contrast.
- Keyboard navigation.
- Reduced-motion preference.

---

# 16. Data Management and Synchronization

The application should protect user data and make it easy to move between devices.

### Local Persistence

All important user data should persist after closing and reopening the application.

This includes:

- Tasks.
- Schedules.
- Habits and their history.
- Focus statistics.
- Goals.
- Notes.
- XP and coins.
- Achievements.
- Unlocked items.
- Customization preferences.

### Backup and Restore

Allow users to export their data and restore it later.

### Import and Export

Support practical formats where appropriate, such as JSON and CSV.

### Cloud Synchronization

An advanced feature allowing users to access their data across multiple devices.

Cloud synchronization should handle conflicting changes safely and avoid accidental data loss.

The application should remain useful even when synchronization is unavailable.

---

# 17. User Interface and Visual Design

## Design Philosophy

Nazmli should look like a modern, polished productivity application.

The interface should be:

- Clean.
- Elegant.
- Modern.
- Consistent.
- Easy to navigate.
- Visually engaging without being distracting.

Avoid excessive gradients, unnecessary decorations, crowded dashboards, oversized cards, and generic AI-generated dashboard aesthetics.

The visual design should communicate clarity and productivity.

### Layout

Use a consistent layout system across all sections.

Recommended structure:

- Sidebar or compact navigation.
- Main content area.
- Consistent headers.
- Reusable cards and components.
- Clear action buttons.
- Consistent spacing.
- Organized settings pages.

### Visual Hierarchy

Important information should be immediately visible.

Examples:

- Today's priorities.
- Upcoming deadlines.
- Current task.
- Progress indicators.
- Active focus timer.

### Design Consistency

All sections should feel like parts of the same product.

Themes should change the application's visual identity while preserving usability and consistency.

### Responsive Design

The application should work properly on:

- Desktop monitors.
- Laptops.
- Tablets.
- Mobile screens.

Desktop should receive particular attention because it is the primary target.

---

# 18. Technical and Functional Requirements

The application must be fully functional, not merely a collection of static screens.

### General Requirements

- Use a maintainable and modular architecture.
- Keep components reusable.
- Separate business logic from interface components.
- Use a consistent data model.
- Handle invalid input gracefully.
- Prevent accidental data loss.
- Provide useful loading, empty, and error states.
- Ensure all buttons and controls perform their intended actions.
- Maintain accessibility and keyboard usability.

### Scheduling Logic

The scheduling engine should be independent of the interface.

It should be testable and handle:

- Availability.
- Task durations.
- Priorities.
- Deadlines.
- Fixed appointments.
- Breaks.
- Scheduling conflicts.
- Rescheduling.

### Data Integrity

Ensure that:

- Completing a task does not create duplicate rewards.
- Reopening the application does not reset progression.
- Repeated notifications do not repeatedly grant rewards.
- Recurring tasks retain their history.
- Habit history remains accurate.
- Purchased or unlocked items remain owned.
- XP and coin transactions are recorded consistently.

### Performance

The application should remain responsive when users have many tasks, habits, notes, and historical records.

Avoid unnecessary background processing and excessive animations.

### Architecture

Choose an appropriate technology stack based on the project's requirements.

Keep the application modular enough to support future features without requiring a complete rewrite.

If AI services, calendar integrations, or cloud synchronization are added, isolate them behind clear service interfaces.

Do not make the core planner dependent on an external AI service.

---

# 19. Development Roadmap and Priorities

The project contains many features. They should be developed in a structured order.

## Phase 1 — Core Application

Build a complete, polished productivity application.

Essential functionality:

- Main navigation.
- Dashboard.
- Task management.
- Intelligent planner.
- Calendar.
- Habit tracking.
- Pomodoro timer.
- Settings.
- Arabic and English support.
- Persistent local data.

The core application must work reliably before introducing extensive gamification.

## Phase 2 — Gamification Foundation

Implement:

- XP system.
- Levels.
- Coin system.
- Achievement system.
- Basic daily and weekly challenges.
- Reward history.

Make sure rewards are granted correctly and cannot be duplicated through repeated actions.

## Phase 3 — Rewards and Customization

Implement:

- Rewards Shop.
- Unlockable themes.
- Custom color palettes.
- Backgrounds.
- Icons.
- Fonts.
- Timer sounds.
- Customization inventory.
- Theme previews.
- Equipping and unequipping items.

This phase should make the rewards system feel like a natural part of Nazmli.

## Phase 4 — Productivity Expansion

Implement:

- Recurring tasks.
- Subtasks.
- Task splitting.
- Smart rescheduling.
- Conflict detection.
- Goals and milestones.
- Notes.
- Advanced search and filters.
- Notification center.

## Phase 5 — Analytics and Intelligence

Implement:

- Weekly and monthly reports.
- Advanced productivity analytics.
- Task duration recommendations.
- Energy-aware scheduling.
- Improved natural-language assistant.
- Context-aware schedule management.

## Phase 6 — Advanced Integrations

Implement:

- Cloud synchronization.
- Calendar integration.
- Advanced backup and restore.
- Import and export.
- Additional dashboard widgets.
- Further customization options.

These phases are a development order, not a restriction on the final product. The long-term goal is to deliver the complete vision.

---

# 20. Instructions to the AI Development Agent

You are responsible for designing and developing Nazmli from scratch.

Treat this document as the main product specification.

### Your Responsibilities

1. Understand the entire product before making architectural decisions.
2. Design a consistent visual identity for Nazmli.
3. Create a clear application structure and navigation.
4. Implement the core productivity functionality.
5. Implement the rewards system as an integrated application feature.
6. Ensure all sections share data and work together.
7. Build a maintainable architecture that supports future expansion.
8. Test functionality and fix issues rather than leaving incomplete interactions.
9. Prioritize usability, reliability, and visual quality.

### Important Design Decisions

- Nazmli is primarily a productivity application.
- Gamification is an enhancement, not the main purpose.
- The main unlockable rewards are themes and application customizations.
- Do not introduce a separate virtual world, garden, island, room, or character system.
- Do not make the interface resemble a conventional mobile game.
- Keep the interface elegant and professional.
- Make the rewards shop visually appealing and enjoyable.
- Ensure that all unlocked customization items have a real effect on the application.
- Keep basic productivity features accessible without grinding or leveling up.

### Implementation Expectations

Do not stop at producing mockups or a visual prototype.

Implement real functionality, persistent data, working interactions, and meaningful connections between features.

If a feature is too large to implement immediately, build the architecture for it and clearly identify what remains incomplete.

Do not silently omit features from this specification.

When a decision is necessary, choose the solution that best supports Nazmli's core principles and maintainability.

### Final Product Goal

The finished Nazmli should feel like one cohesive application where users can:

- Organize their responsibilities.
- Automatically plan their time.
- Manage tasks and deadlines.
- Build consistent habits.
- Focus on their work.
- Track personal goals.
- Understand their productivity.
- Earn meaningful rewards.
- Unlock themes and personalize their application.
- Maintain a sustainable and enjoyable productivity routine.

**Nazmli should make getting things done easier, seeing progress more satisfying, and returning to the application something users genuinely enjoy.**