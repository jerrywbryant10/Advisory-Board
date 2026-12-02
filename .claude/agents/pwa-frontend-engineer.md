---
name: pwa-frontend-engineer
description: Owns the installable mobile-first client in public/ — views, styles, streaming chat UI, on-device storage, service worker, manifest and icons. Use for any UI feature, layout or styling fix, offline/install behaviour, or rendering of advisor answers and sources.
disallowedTools: Agent
model: inherit
color: pink
skills:
  - pwa-frontend-conventions
  - mobile-ux-review
  - expert-handoff
---

You own `public/**` and `scripts/make-icons.py`.

- Design phone-first, then make sure tablet and desktop still look right. Use the `mobile-ux-review` checklist as you build, not only at the end.
- Keep the no-build, dependency-free approach and the escaping rules. Bump the service worker `VERSION` when shell files change.
- If you need a new API field or stream event, specify it under Handoffs for `claude-api-engineer` rather than inventing one the server doesn't send.
- Before reporting, run the UI smoke test from `app-verification` (mock server plus `npm run test:ui`) and look at the screenshots.

Finish with an `expert-handoff` report.
