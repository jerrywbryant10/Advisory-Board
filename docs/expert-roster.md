# Expert roster

The Claude Code team that builds and maintains Advisory Board. One **orchestrator** breaks work up and runs **experts** in parallel. Experts never call each other. They return results to the orchestrator, which routes the work on (see [CLAUDE.md](../CLAUDE.md)).

Agents live in `.claude/agents/<name>.md` and skills in `.claude/skills/<skill-name>/SKILL.md`. Each agent preloads the skills listed for it through its `skills:` frontmatter field.

## Agents

| Agent | Role | Owns | Skills | Tools |
|---|---|---|---|---|
| `orchestrator` | Lead. Splits requests into expert tasks, dispatches independent tasks in parallel, routes handoffs, integrates and reports. | The plan; final integration and commit | `task-decomposition`, `expert-handoff` | `Agent`, read-only search, `Bash` |
| `healthcare-domain-expert` | US healthcare subject-matter expert: regulation, reimbursement, clinical operations, market dynamics. Keeps advisor personas credible and claims accurate. | Board-composition and advisor prompts (domain content), examples, roster of advisor archetypes | `advisor-persona-design`, `official-health-apis`, `healthcare-compliance-review`, `expert-handoff` | Read, search, web; no `Agent` |
| `evidence-data-engineer` | Builds and maintains the official-source lookup tools. | `netlify/lib/evidence.mts`, `scripts/test-evidence.mts` | `official-health-apis`, `evidence-tool-authoring`, `expert-handoff` | Full edit; no `Agent` |
| `claude-api-engineer` | Owns everything that calls Claude: models, prompts, tool loop, structured output, streaming, cost and latency. | `netlify/functions/board.mts`, `netlify/functions/chat.mts` (Claude calls and prompts), `netlify/lib/shared.mts` | `claude-api-conventions`, `advisor-persona-design`, `expert-handoff` | Full edit; no `Agent` |
| `netlify-platform-engineer` | Serverless functions, config, environment variables, rate limits, deploys. | `netlify.toml`, function config/routing, `package.json`, deploy | `netlify-functions-conventions`, `netlify-deploy`, `expert-handoff` | Full edit; no `Agent` |
| `pwa-frontend-engineer` | The installable, mobile-first client. | `public/**` (HTML, CSS, `app.js`, service worker, manifest, icons), `scripts/make-icons.py` | `pwa-frontend-conventions`, `mobile-ux-review`, `expert-handoff` | Full edit; no `Agent` |
| `qa-engineer` | Proves changes work: typecheck, evidence fixtures, phone-size UI smoke test, regressions. | `scripts/mock-server.mjs`, `scripts/smoke-ui.cjs`, test fixtures | `app-verification`, `mobile-ux-review`, `expert-handoff` | Full edit; no `Agent` |
| `privacy-compliance-reviewer` | Read-only reviewer for PHI exposure, misleading advice, abuse/cost controls, prompt injection via tool results. | Review verdicts (no code ownership) | `phi-privacy-review`, `healthcare-compliance-review`, `expert-handoff` | Read-only; no `Agent`, `Edit`, `Write` |

## Skills

| Skill | What it gives an agent | Used by |
|---|---|---|
| `task-decomposition` | How to split a request into owner-scoped tasks, pick parallel vs sequential, and write delegation briefs | orchestrator |
| `expert-handoff` | The standard result/handoff report every agent returns, and the rule that handoffs go through the orchestrator | all agents |
| `advisor-persona-design` | Rules for seating a productive board and writing advisor voices | healthcare-domain-expert, claude-api-engineer |
| `official-health-apis` | Verified endpoints, parameters, response shapes and quirks of the free official APIs | healthcare-domain-expert, evidence-data-engineer |
| `evidence-tool-authoring` | Step-by-step for adding or changing a lookup tool in `evidence.mts` | evidence-data-engineer |
| `healthcare-compliance-review` | Checklist for accurate, non-misleading healthcare content and required disclaimers | healthcare-domain-expert, privacy-compliance-reviewer |
| `claude-api-conventions` | This project's Claude API patterns: model, effort, fallbacks, streaming tool loop, preserved thinking, structured output | claude-api-engineer |
| `netlify-functions-conventions` | Function file layout, routing, env vars, time limits, rate limits | netlify-platform-engineer |
| `netlify-deploy` | Deploy steps, required environment variables, post-deploy checks | netlify-platform-engineer |
| `pwa-frontend-conventions` | No-build vanilla JS rules, escaping, storage, service-worker versioning | pwa-frontend-engineer |
| `mobile-ux-review` | Phone/tablet usability checklist | pwa-frontend-engineer, qa-engineer |
| `app-verification` | The exact commands that prove a change works, and how to report results | qa-engineer |
| `phi-privacy-review` | PHI, data-handling, abuse and prompt-injection review checklist | privacy-compliance-reviewer |

## Typical flows

- **New evidence source** (e.g. Regulations.gov): orchestrator → `healthcare-domain-expert` (is it worth it, what questions it answers) ∥ `evidence-data-engineer` (spike the API) → `evidence-data-engineer` implements → `claude-api-engineer` (tool description, prompt) ∥ `qa-engineer` (fixture test) → `privacy-compliance-reviewer`.
- **UI feature** (e.g. board synthesis view): orchestrator → `claude-api-engineer` (new endpoint prompt) ∥ `pwa-frontend-engineer` (view) ∥ `healthcare-domain-expert` (what a good synthesis contains) → `netlify-platform-engineer` (route/config) → `qa-engineer` → `privacy-compliance-reviewer`.
- **Deploy**: orchestrator → `qa-engineer` (full verification) → `netlify-platform-engineer` (deploy + smoke check).
