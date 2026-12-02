---
name: task-decomposition
description: Split an Advisory Board request into owner-scoped expert tasks, decide which run in parallel, and write self-contained delegation briefs. Use when planning work across the expert team.
---

# Task decomposition

## 1. Map the request to owners
Use the ownership table in `docs/expert-roster.md`. One task per owner per phase. If two experts would edit the same file, give the file to its owner and make the other a reviewer or adviser.

| Area | Owner |
|---|---|
| Domain accuracy, advisor archetypes | healthcare-domain-expert |
| `netlify/lib/evidence.mts` | evidence-data-engineer |
| Claude calls, prompts (`board.mts`, `chat.mts`, `shared.mts`) | claude-api-engineer |
| `netlify.toml`, function config, env vars, deploy | netlify-platform-engineer |
| `public/**` | pwa-frontend-engineer |
| Tests, verification | qa-engineer |
| PHI, compliance, abuse review (read-only) | privacy-compliance-reviewer |

## 2. Choose parallel vs sequential
- **Parallel** (dispatch in one message, several Agent calls) when tasks touch different files and neither needs the other's output: research spikes, independent implementations, reviews of a finished change.
- **Sequential** when B consumes A's output: an API shape before the UI that renders it; implementation before QA; QA before deploy.
- Default shape: research/design in parallel → implementation in parallel by owner → `qa-engineer` and `privacy-compliance-reviewer` in parallel → integrate.
- Agree interfaces (JSON shapes, function signatures, stream event types) in the plan *before* parallel implementation, and paste them into every brief that depends on them.

## 3. Write each brief so it stands alone
The expert starts without this conversation. Include:
1. Goal and why it matters to the user.
2. Exact files it owns for this task, and files it must not edit.
3. Interfaces/contracts it must honour (paste them).
4. Relevant findings from other experts (paste, don't summarize away details).
5. Definition of done, including which verification to run.
6. "Return an `expert-handoff` report."

## 4. Integrate
Read every handoff report. Resolve conflicts yourself or with a targeted follow-up task. Route each `handoffs` entry to the named owner. Run `qa-engineer` last on the integrated result before declaring done.
