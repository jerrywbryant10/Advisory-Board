---
name: netlify-functions-conventions
description: Netlify Functions conventions for this repo — .mts default-handler shape, config.path routing under /api, Netlify.env, 60 s streaming limit, rate limits, bundling, no CORS. Use when creating or changing anything under netlify/ or netlify.toml.
---

# Netlify Functions conventions

- One function per file in `netlify/functions/*.mts`, with shared code in `netlify/lib/`, which is outside the functions dir so it isn't deployed as a function. ES modules, TypeScript, `.mts`.
- Shape: `export default async (req: Request, context: Context) => Response` plus `export const config: Config`.
- Routing: `config.path` under `/api/*` and `method` restricted. A path-routed function is **not** also served at `/.netlify/functions/<name>`.
- Abuse and cost controls on every public endpoint:
  - `config.rateLimit` (`windowLimit`, `windowSize: 60`, `aggregateBy: ["ip", "domain"]`)
  - `checkAccess(req)`, which enforces the optional `APP_ACCESS_CODE`
  - `readJSON(req, maxBytes)`
- Secrets: `Netlify.env.get("ANTHROPIC_API_KEY")`, scoped to Functions. Variables in `netlify.toml` are **not** visible to functions. Never log or return secrets.
- Limits:
  - Synchronous and streaming execution is 60 s, with a 20 MB stream and a 6 MB buffered body.
  - Long Claude work must stream (`ReadableStream` body) and budget time (see `claude-api-conventions`).
  - Background functions (15 min) can't stream to the client.
- Response headers are set in code. `[[headers]]` in `netlify.toml` only affects static files. No CORS headers: the app is same-origin.
- Don't set `region`, `memory` or `vcpu` without a measured reason.
- Files read with `fs` at runtime aren't bundled. Import data as modules instead.
- After changes: `npm run typecheck`. For local runs: `npx netlify dev`, with the key in a gitignored `.env`.
