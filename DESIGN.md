# Nazmli Design System

## Visual direction

Nazmli combines a calm productivity workspace with an Islamic geometric visual language. The interface should feel focused and trustworthy: muted surfaces, clear hierarchy, restrained gold accents, and meaningful emerald/green primary actions.

## Core palette

- Primary: `#006C47` in light mode, `#04E199` in dark mode.
- Secondary: `#A93349` in light mode, `#FF6B81` in dark mode.
- Gold: `#945600` in light mode, `#E5B85C` in dark mode.
- Background: `#F1FCF8` in light mode, `#0B1513` in dark mode.
- Surface text: `#131D1B` in light mode, `#DAE5E1` in dark mode.
- Outline: use `nz-outline-variant` for most component borders and reserve `nz-outline` for stronger boundaries.

## Typography

- Display/headings: Libre Baskerville, with Noto Sans Arabic as the Arabic fallback.
- Body and labels: Inter, Segoe UI, and Noto Sans Arabic.
- Monospace/time values: Courier Prime with a Noto Sans Arabic fallback.
- Use 42/30px display sizes, 24/20px headlines, 18/15px titles, 13-15px body text, and 12px labels.
- Preserve tabular numerals for timers, dates, durations, and counters.

## Spacing and shape

- Standard gutters: 4, 8, 12, 16, 24px.
- Page padding: 24px, reduced on narrow windows.
- Radius: 8px standard; use 12px for cards and 16px only for prominent surfaces.
- Avoid oversized radii and heavy shadows. Depth should come mainly from tonal surfaces and subtle borders.

## Components

- Use one clear primary action per section or dialog.
- Cards use surface-low or surface-high backgrounds, a subtle outline, and no excessive decoration.
- Navigation uses text plus icon in the expanded sidebar and icon-only with tooltips in collapsed mode.
- On windows 440px wide or smaller, or 500px tall or shorter, provide the compact bottom navigation because the sidebar is hidden.
- Toggles use a visible track and knob with an associated text label.
- Status, success, warning, and destructive actions use primary, gold, secondary, and neutral surface tones consistently.
- Empty states include a compact icon medallion, a short explanation, and one clear next action.

## Interaction

- All clickable controls need visible hover and keyboard focus states.
- Dialogs must be modal, close with Escape, trap keyboard focus, and restore focus to the trigger.
- Use toasts for brief confirmations and Undo for destructive task or habit actions.
- Preserve motion as brief and directional: 150-250ms for hover and panel transitions, with reduced-motion support.
- Never use animation alone to communicate state.

## Responsive behavior

- Desktop-first: preserve the two-column workspace at normal widths.
- The sidebar collapses around 1024px and 820px; the bottom navigation appears for compact app windows.
- Today and Analytics should remain usable without horizontal overflow.
- Search and primary actions must remain available outside the expanded sidebar.

## Accessibility

- Maintain WCAG AA contrast for text and controls.
- Do not communicate status through color alone.
- Use real labels, `aria-label`, `aria-current="page"`, and `role="switch"` where appropriate.
- All icon-only controls require a visible tooltip or accessible name.
- Honor keyboard navigation, text scaling, RTL layout, and reduced-motion preferences.
