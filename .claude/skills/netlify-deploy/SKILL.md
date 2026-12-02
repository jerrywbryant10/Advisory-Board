---
name: netlify-deploy
description: Deploy Advisory Board to Netlify and confirm it works — Git-connected project setup, required environment variables, deploy, and post-deploy smoke checks of the PWA and /api endpoints. Use when deploying, changing environment variables, or diagnosing a production issue.
---

# Deploying to Netlify

## Preconditions
- `qa-engineer` reported `app-verification` passing on the commit being deployed.
- The deploy target is confirmed with the user. Never create a new Netlify project or change the production branch without asking.

## Project setup (once)
- Import the GitHub repo (`jerrywbryant10/Advisory-Board`), production branch `main`. Build settings come from `netlify.toml`: publish `public/`, functions `netlify/functions/`, esbuild bundler.
- Environment variables, scope **Functions**, set by the user in the Netlify UI. Never paste key values into chat, code or commits.
  - `ANTHROPIC_API_KEY` (required)
  - `APP_ACCESS_CODE` (recommended for a public URL)
  - `ADVISOR_MODEL` (optional; defaults to `claude-opus-5-5`)
- Env changes need a redeploy to take effect.

## Deploy
Push to `main`, which triggers continuous deployment, or use the Netlify MCP or CLI deploy for the linked site.

## Post-deploy checks
1. Open `/` on a phone-width viewport. The page loads and the service worker registers.
2. `POST /api/board` without the access code returns 401 when `APP_ACCESS_CODE` is set. With the code and a sample scenario, it returns 3-4 advisors.
3. `POST /api/chat` streams `status`/`text` events and ends with `done` in under 60 s. At least one answer shows sources.
4. Check function logs for errors: 500 "missing ANTHROPIC_API_KEY", 502 auth, 429 rate limits.

Report the deploy URL, the commit and each check's outcome in the handoff.
