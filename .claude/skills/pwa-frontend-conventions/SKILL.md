---
name: pwa-frontend-conventions
description: Conventions for the Advisory Board PWA client in public/ — no-build vanilla ES modules, hash routing, safe rendering, on-device storage, NDJSON streaming, service worker versioning, manifest and icons. Use when editing any file under public/.
---

# PWA frontend conventions

- **No build step.** Use plain ES modules in `public/app.js`, `styles.css` and `index.html`. No frameworks, no npm runtime deps, no CDNs: the app must work offline from the service-worker cache.
- **Routing:** hash routes `#/`, `#/b/{boardId}`, `#/b/{boardId}/{advisorId}`, handled in `route()`. Views are functions that render into `#app` and call `setChrome()`.
- **Safety:** every dynamic string goes through `esc()`, or `md()` for model text. `md()` escapes first, then applies a small markdown subset. Never assign model or user text to `innerHTML` unescaped. External links use `target="_blank" rel="noopener noreferrer"`.
- **Storage:** boards and chats are in `localStorage` (`ab.boards.v1`) on this device only, capped at 30 boards. Wrap every access in try/catch. Chat history alternates user/assistant: on a failed send, pop the user turn and restore the text to the input.
- **API:** `api()` adds `x-access-code`. A 401 opens Settings. Chat responses are NDJSON, read with `ndjson()`. The event contract is owned with `claude-api-engineer` (see `claude-api-conventions`).
- **Service worker** (`public/sw.js`):
  - Bump `VERSION` whenever shell files change, and add new shell files to `SHELL`.
  - Never cache `/api/*`.
  - Navigations are network-first; assets are stale-while-revalidate.
- **Theming:** use colour tokens on `:root` with a `prefers-color-scheme: dark` override. Use tokens, not literal colours, in components.
- **Icons:** edit `public/icons/icon.svg` and mirror it in `scripts/make-icons.py`, then run `npm run icons`. Keep the maskable variant's glyph inside the safe zone.
- **Shared types:** the `Board`/`Advisor` shape mirrors `netlify/lib/shared.mts`.
