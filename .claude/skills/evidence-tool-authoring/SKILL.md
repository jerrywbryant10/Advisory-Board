---
name: evidence-tool-authoring
description: Step-by-step procedure for adding or changing an official-source lookup tool in netlify/lib/evidence.mts, including schema, validation, formatting, source links and tests. Use when implementing a new evidence source or fixing an existing one.
---

# Authoring an evidence tool

All tools live in `netlify/lib/evidence.mts`. Each one has an implementation, a schema entry, a label, a dispatch case, and a fixture test.

1. **Verify the API first.** Fetch one real response and note the exact fields (see `official-health-apis`). Never write a parser from memory.
2. **Implement** `async function myTool(query): Promise<ToolOutcome>`:
   - Call `getJSON(url)`, which adds the UA header and an 8 s timeout. Build query strings with `URLSearchParams`.
   - Return `text`: compact, numbered `[n]` lines with the facts the model needs, plus totals. Use `clip()` for long or HTML fields. Keep it under about 3k characters.
   - Return `sources: Source[]`: `{title, url, source, detail}` with a human-facing primary-source URL, not the raw API URL.
3. **Add the schema** to `EVIDENCE_TOOLS`:
   - snake_case `name`
   - a description saying *when* to use it, with an example query
   - `required` fields
   - `eager_input_streaming: true`
4. **Label it** in `TOOL_LABELS`. The UI shows "Checking {label}…".
5. **Dispatch and validate** in `runEvidenceTool`:
   - Inputs stream eagerly and are not validated by the API, so check each field (type, length, enum) and return `INVALID_INPUT: …` with `isError: true` when one is bad.
   - `runEvidenceTool` must never throw.
6. **Test**: add a fixture to `scripts/test-evidence.mts` and run `npm run test:evidence`. Then run `npm run typecheck`.
7. **Hand off**:
   - `claude-api-engineer`, if the system prompt should mention the new source.
   - `healthcare-domain-expert`, to sanity-check what the source is good for.
