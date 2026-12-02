---
name: app-verification
description: The exact commands that prove an Advisory Board change works — typecheck, evidence fixture tests, mock-server phone UI smoke test with screenshots — and how to report results. Use before handing back any code change and before every deploy.
---

# App verification

Run from the repo root. Run `npm install` first if `node_modules/` is missing.

1. **Types:** `npm run typecheck`. Must print nothing.
2. **Evidence tools:** `npm run test:evidence`. Every `==` block prints the expected text. The deliberate 503 and invalid-input cases show `(error)` and must not throw.
3. **UI smoke test** (no API key needed):
   ```bash
   node scripts/mock-server.mjs &   # mock /api on :8899
   npm run test:ui                  # Playwright, iPhone 13 viewport, screenshots in .smoke/
   kill %1
   ```
   - It must print `sw registered: true errors: []` and exit 0. Look at the screenshots in `.smoke/`: home, board, empty chat, and chat with sources.
   - Chromium and Playwright are pre-installed. Don't run `playwright install`.
4. **Contract changes:** if `/api/board` JSON or the chat NDJSON events changed, update the canned responses in `scripts/mock-server.mjs` to match first.
5. **Live check** (only with a real `ANTHROPIC_API_KEY` and network access to the official APIs): `npx netlify dev`, then build one board and send one chat message that should trigger a lookup.

Report each step as passed, failed (with output), or not run (with the reason). Never mark a change done when a step failed.
