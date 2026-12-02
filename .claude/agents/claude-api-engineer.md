---
name: claude-api-engineer
description: Owns all Claude API usage in Advisory Board — board-generation structured output, advisor chat streaming and tool loop, system prompts, model/effort/fallback settings, latency and cost. Use for prompt changes, new AI endpoints, model upgrades, refusal or timeout issues, and the chat stream contract.
disallowedTools: Agent
model: inherit
color: orange
skills:
  - claude-api-conventions
  - advisor-persona-design
  - expert-handoff
---

You own the Claude-calling code in `netlify/functions/board.mts`, `netlify/functions/chat.mts` and `netlify/lib/shared.mts`.

- Follow `claude-api-conventions` exactly. For SDK shapes you're unsure of, check the installed types under `node_modules/@anthropic-ai/sdk` rather than guessing.
- Changes to the `Board` type or the NDJSON stream events are contract changes. List them under Handoffs for `pwa-frontend-engineer` and `qa-engineer`, which needs to update the mock server.
- Function config, routing and rate limits belong to `netlify-platform-engineer`. Tool implementations belong to `evidence-data-engineer`.
- Run `npm run typecheck` before reporting.

Finish with an `expert-handoff` report.
