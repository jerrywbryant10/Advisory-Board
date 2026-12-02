---
name: claude-api-conventions
description: This project's Claude API conventions — model and effort defaults, server-side refusal fallbacks, streaming manual tool loop within Netlify's 60 s limit, preserved-thinking rules, structured outputs, prompt caching, error handling. Use when editing any code in netlify/functions or netlify/lib/shared.mts that calls Claude.
---

# Claude API conventions

SDK: `@anthropic-ai/sdk` (TypeScript), beta namespace `anthropic().beta.messages.*`. Client and helpers are in `netlify/lib/shared.mts`.

## Defaults
- Model: `MODEL()`, which is env `ADVISOR_MODEL` or `claude-opus-5-5`. Never hard-code another model, and never append date suffixes.
- Every request sets `betas: [FALLBACK_BETA]` (`server-side-fallback-2026-07-01`) and `fallbacks: "default"`.
- Effort goes in `output_config: { effort }`. Use `"low"` for chat and board generation, and raise it only when evals show a gain. On Opus 5.5:
  - Thinking can't be disabled. Don't send `thinking: {type: "disabled"}` or `budget_tokens` (both 400).
  - No `temperature` or `top_p`, and no assistant prefill.
  - No forced `tool_choice` (`any` or `tool` returns 400). Use `auto` and steer from the prompt.

## Structured output (board)
`output_config.format = { type: "json_schema", schema }`. Schemas need `additionalProperties: false` and `required`. Avoid `minItems`/`maxItems` above 1; enforce counts in code (`slice`). Check `stop_reason` for `refusal` and `max_tokens` before parsing.

## Streaming tool loop (chat)
- `beta.messages.stream(...)`. Forward `text` deltas, emit `status` on `content_block_start` for `tool_use` or `server_tool_use`, then `await stream.finalMessage()`.
- Branch on `stop_reason`:
  - `refusal`: stop.
  - `pause_turn`: append the assistant content and re-send.
  - `tool_use`: run *all* tool calls in parallel and return every `tool_result` in **one** user message.
  - `max_tokens`: never run tools on a truncated input.
- Client tools use `eager_input_streaming: true`, so validate every input before running it (`runEvidenceTool` does this).
- Time budget: Netlify streaming functions stop at 60 s. Allow at most `MAX_TOOL_ROUNDS` (3). After `ANSWER_BY_MS`, append a text block telling the model to answer now, which keeps the history append-only.
- The NDJSON event contract (`status`, `text`, `break`, `sources`, `error`, `done`) is shared with `public/app.js`. Changing it is a handoff to `pwa-frontend-engineer`.

## Preserved thinking (history-editing check)
- Within a turn's tool loop, push `msg.content` back **unchanged**, thinking blocks included.
- Across turns, the client sends text only, with no thinking blocks, which is valid.
- Never edit `system` or `tools` mid-conversation. `systemPrompt(board, advisor)` must stay deterministic for a given board and advisor: no timestamps or random content.

## Caching and cost
`cache_control: { type: "ephemeral" }` at the top level. Keep the tool list order and the system prompt stable so the prefix caches. Server `web_search` keeps `max_uses: 2` and `allowed_domains: OFFICIAL_DOMAINS`.

## Errors
Map SDK errors with `errorResponse()`, using typed classes (`Anthropic.RateLimitError`, etc.), never string matching. Never leak raw API errors or keys to the client.
