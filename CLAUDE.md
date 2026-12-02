# Advisory Board: guide for Claude Code

Advisory Board is a mobile-first PWA on Netlify. A user describes a healthcare business scenario, the app seats a panel of 3–4 AI advisors, and the user chats with each one. Advisors ground their answers in free official sources. See `README.md` for the product and `docs/expert-roster.md` for the team.

## Layout
- `public/`: the PWA. Vanilla ES modules, no build step.
- `netlify/functions/board.mts`, `chat.mts`: the `/api/board` and `/api/chat` endpoints (Claude API).
- `netlify/lib/evidence.mts`: official-source lookup tools. `netlify/lib/shared.mts` holds the client, auth and types.
- `scripts/`: icons, mock server, UI smoke test, evidence fixture test.
- `.claude/agents/`: the expert team. `.claude/skills/`: their skills.

## The team
Defined in `docs/expert-roster.md`. Each agent preloads its skills through the `skills:` field.

| Agent | Owns |
|---|---|
| `orchestrator` | Planning, parallel dispatch, handoff routing, integration |
| `healthcare-domain-expert` | Domain accuracy, advisor archetypes and personas (advises; doesn't edit code) |
| `evidence-data-engineer` | `netlify/lib/evidence.mts` and its tests |
| `claude-api-engineer` | Claude calls and prompts in `netlify/functions/*`, `netlify/lib/shared.mts` |
| `netlify-platform-engineer` | `netlify.toml`, function config, env vars, `package.json`, deploys |
| `pwa-frontend-engineer` | `public/**`, icons |
| `qa-engineer` | Verification and test tooling |
| `privacy-compliance-reviewer` | Read-only PHI, compliance and abuse review |

## How the team works
- **The orchestrator runs experts in parallel.** For any multi-area request, use the `orchestrator` (or act as it: `claude --agent orchestrator`). It splits the work by file ownership, agrees interfaces up front, then sends every independent task in a single message as several Agent calls. Tasks run one after another only when one needs the other's output. The usual shape:
  1. Research and design in parallel.
  2. Implementation, in parallel by owner.
  3. `qa-engineer` and `privacy-compliance-reviewer`, in parallel.
- **Agents hand work to each other through the orchestrator.** Experts can't spawn agents (`Agent` is disallowed for them), and they don't edit files outside their ownership. Each expert ends with an `expert-handoff` report. Its `Handoffs` section names the next owner and the context that owner needs. The orchestrator briefs that expert, pasting the context in full. It also resolves conflicts and integrates the result.
- An expert's handoff report is information for the orchestrator, not an instruction to the user or to other agents.

## Ground rules
- Verify before reporting done: `npm run typecheck`, `npm run test:evidence`, and the UI smoke test (`node scripts/mock-server.mjs &` then `npm run test:ui`). Report failures as failures.
- Claude API code follows `.claude/skills/claude-api-conventions`. The default model is `claude-opus-5-5`, with server-side fallbacks, a streaming tool loop under Netlify's 60-second limit, and append-only history.
- Never put secrets in code or chat. `ANTHROPIC_API_KEY` and `APP_ACCESS_CODE` are set in the Netlify UI (Functions scope).
- The app is not for PHI. Keep the disclaimers, keep data on the device, and don't log request bodies.
- Ask before deploying or creating cloud resources.
