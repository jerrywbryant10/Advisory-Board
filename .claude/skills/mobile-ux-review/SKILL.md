---
name: mobile-ux-review
description: Phone and tablet usability checklist for the Advisory Board PWA — layout at 320-430 px, touch targets, safe areas, keyboard and composer behaviour, streaming states, offline, install, dark mode, accessibility. Use when building or reviewing any UI change.
---

# Mobile UX review

Check at 375×812 (iPhone), 390×844, 320 px wide, and 820×1180 (iPad), in light and dark mode.

- **Layout:** no horizontal scroll. Content has a 16 px gutter plus `env(safe-area-inset-*)`. Long names, titles and URLs wrap or ellipsize.
- **Touch:** targets are at least 44×44 px, with 8 px between adjacent targets. Primary actions sit in thumb reach.
- **Text:** inputs are 16 px or larger, so iOS doesn't zoom. Body text is 15-16 px with line height ≥ 1.4.
- **Composer:**
  - Sticks to the bottom above the safe area and auto-grows up to 40% of the viewport height.
  - Enter sends only on hover-capable devices. On touch, Enter inserts a newline.
  - Disabled while a reply streams.
- **Streaming:** status lines ("Checking Federal Register…") appear right away. Auto-scroll only when the user is near the bottom. Errors are visible and the input text is restored.
- **Navigation:**
  - Back returns from chat to board to home.
  - The advisor switcher scrolls horizontally and marks the current advisor (`aria-current`).
  - Switching mid-stream aborts the request cleanly.
- **Offline and install:**
  - The offline banner shows, and saved boards stay readable.
  - Settings shows the right install hint (iOS Share → Add to Home Screen).
  - The manifest's icons and `theme_color` are present.
- **Accessibility:**
  - Icon buttons have `aria-label`, the thread has `aria-live="polite"`, focus is visible, and colour contrast is ≥ 4.5:1.
  - `prefers-reduced-motion` stops the pulse animation.

Report each failure with a screenshot path and `file:line` of the cause.
