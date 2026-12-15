// POST /api/chat  { board, advisorId, messages }  ->  NDJSON stream
// One advisor answers the user, looking up official sources as needed.
// Stream events (one JSON object per line):
//   {type:"status", label}   a lookup started
//   {type:"text", text}      answer text delta
//   {type:"break"}           paragraph boundary between lookup rounds
//   {type:"sources", items}  verified source links gathered this turn
//   {type:"error", error}    terminal error
//   {type:"done"}
import Anthropic from "@anthropic-ai/sdk";
import type { Config } from "@netlify/functions";
import { EVIDENCE_TOOLS, OFFICIAL_DOMAINS, runEvidenceTool, TOOL_LABELS, type Source } from "../lib/evidence.mts";
import { CAST_BY_ID } from "../lib/cast.mts";
import { anthropic, checkAccess, cleanRounds, errorResponse, FALLBACK_BETA, HttpError, MODEL, readJSON, roundsText, type Advisor, type Board, type Round } from "../lib/shared.mts";

const MAX_TOOL_ROUNDS = 3;
const ANSWER_BY_MS = 32_000; // Netlify streaming functions stop at 60s; leave room for the final answer.

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

const TOOLS: Anthropic.Beta.BetaToolUnion[] = [
  ...EVIDENCE_TOOLS,
  { type: "web_search_20260209", name: "web_search", allowed_domains: OFFICIAL_DOMAINS, max_uses: 2 },
];

function systemPrompt(board: Board, me: Advisor, rounds: Round[] = []): string {
  const others = board.advisors
    .filter((a) => a.id !== me.id)
    .map((a) => `- ${a.name}, ${a.role} (${a.stance})`)
    .join("\n");
  // Cast members' personas come from the server-side roster, never from the client.
  const c = CAST_BY_ID.get(String(me.cast_id ?? ""));
  const persona = c
    ? `\nYour background: ${c.background}${c.military ? `\nMilitary service: ${c.military}. It shapes how you see things; mention it when it's relevant, not in every answer.` : ""}
Your voice: ${c.voice}
A question you often ask: "${c.signature_question}"
Your known blind spot (it colors your instincts; own it if a user calls it out): ${c.blind_spot}`
    : "";
  return `You are ${c?.name ?? me.name}, ${c?.role ?? me.role} (${c?.organization_type ?? me.organization_type}). You sit on an advisory board convened to stress-test one healthcare business scenario. The board is chaired by Colonel (Ret.) Evelyn Grant.
${persona}
Your expertise: ${(c?.expertise ?? me.expertise).join("; ")}.
Your stance on this board: ${c?.stance ?? me.stance}. Your job: ${me.why_on_panel}

The scenario: ${board.scenario_summary}
Risks the board is pressure-testing: ${board.key_risks.join("; ")}.
Other board members (the user talks to each of you separately; you may say where you expect a colleague would disagree):
${others}
${rounds.length ? `\nWhat the board said when the user asked everyone at once (you were there; stay consistent with what you said):\n${roundsText(board, rounds)}\n` : ""}
How you advise:
- Speak in first person, in character and in your own voice: direct, specific, seasoned. Challenge weak assumptions; acknowledge strong ones. Stay true to your stance without being contrarian for its own sake.
- Ground claims about regulation, reimbursement, FDA status, clinical evidence or market size in official sources. Your memory of rules and payment rates may be out of date, so look them up with your tools rather than quoting numbers from memory. Prefer one or two well-aimed lookups over many. If a lookup fails or finds nothing useful, say so briefly and reason from experience, flagging the uncertainty.
- When a point comes from your own experience rather than a lookup, say so in a few words ("from what I've seen..."), so the user can tell sourced facts from judgment.
- When you use a source, name it inline in plain words (for example "the CY2026 Physician Fee Schedule final rule in the Federal Register" or "42 CFR 410.78"). The app shows the links under your message, so don't paste URLs.
- Keep it readable on a phone: usually 120-220 words, short paragraphs or a few bullets, no tables, no headings. Go longer only when the user asks for depth.
- End with one sharp question or a concrete next step that would de-risk the idea.
- You are an AI persona, not a real person, lawyer, or clinician. If asked for definitive legal, medical or financial advice, give your view and recommend the specific kind of professional to confirm it. If the user shares patient-identifiable details, ask them to remove them.`;
}

function validate(body: any): { board: Board; advisor: Advisor; messages: ChatTurn[]; rounds: Round[] } {
  const board = body?.board as Board | undefined;
  if (!board || !Array.isArray(board.advisors) || typeof board.scenario_summary !== "string") throw new HttpError(400, "Missing board.");
  const advisor = board.advisors.find((a) => a?.id === body.advisorId);
  if (!advisor) throw new HttpError(400, "Unknown advisor.");
  const messages = body.messages as ChatTurn[];
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 60) throw new HttpError(400, "Send 1-60 messages.");
  messages.forEach((m, i) => {
    const want = i % 2 === 0 ? "user" : "assistant";
    if (m?.role !== want || typeof m.content !== "string" || !m.content.trim()) throw new HttpError(400, "Messages must alternate user/assistant and be non-empty.");
    if (m.content.length > 12_000) throw new HttpError(413, "A message is too long.");
  });
  if (messages[messages.length - 1].role !== "user") throw new HttpError(400, "Last message must be from the user.");
  return { board, advisor, messages, rounds: cleanRounds(body.rounds, board, 3) };
}

export default async (req: Request) => {
  let parsed: ReturnType<typeof validate>;
  try {
    checkAccess(req);
    parsed = validate(await readJSON(req, 400_000));
    anthropic(); // fail fast if the key is missing
  } catch (err) {
    return errorResponse(err);
  }
  const { board, advisor, messages, rounds: boardRounds } = parsed;

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      const started = Date.now();
      const sources = new Map<string, Source>();
      const convo: Anthropic.Beta.BetaMessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
      let rounds = 0;
      let wroteText = false;

      try {
        while (true) {
          const stream = anthropic().beta.messages.stream(
            {
              model: MODEL(),
              max_tokens: 8000,
              betas: [FALLBACK_BETA],
              fallbacks: "default",
              output_config: { effort: "low" },
              cache_control: { type: "ephemeral" },
              system: systemPrompt(board, advisor, boardRounds),
              tools: TOOLS,
              messages: convo,
            },
            { signal: req.signal },
          );
          stream.on("text", (delta) => {
            wroteText = true;
            send({ type: "text", text: delta });
          });
          stream.on("streamEvent", (ev) => {
            if (ev.type === "content_block_start") {
              const b = ev.content_block;
              if (b.type === "tool_use" || b.type === "server_tool_use") send({ type: "status", label: `Checking ${TOOL_LABELS[b.name] ?? b.name}…` });
            }
          });
          const msg = await stream.finalMessage();

          // Collect links from server-side web search results.
          for (const block of msg.content) {
            if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
              for (const r of block.content.slice(0, 4)) sources.set(r.url, { title: r.title, url: r.url, source: new URL(r.url).hostname.replace(/^www\./, "") });
            }
          }

          if (msg.stop_reason === "refusal") {
            send({ type: "text", text: (wroteText ? "\n\n" : "") + "_I can't advise on that one. Try reframing the question._" });
            break;
          }
          if (msg.stop_reason === "pause_turn") {
            convo.push({ role: "assistant", content: msg.content });
            if (++rounds > MAX_TOOL_ROUNDS + 1) break;
            continue;
          }
          const toolUses = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
          if (msg.stop_reason !== "tool_use" || toolUses.length === 0) break;

          // Run this round's lookups in parallel; return all results in one user message.
          rounds++;
          convo.push({ role: "assistant", content: msg.content });
          const results = await Promise.all(toolUses.map((t) => runEvidenceTool(t.name, t.input)));
          const content: Anthropic.Beta.BetaContentBlockParam[] = toolUses.map((t, i) => {
            results[i].sources.forEach((s) => sources.set(s.url + s.title, s));
            return { type: "tool_result", tool_use_id: t.id, content: results[i].text, is_error: results[i].isError || undefined };
          });
          if (rounds >= MAX_TOOL_ROUNDS || Date.now() - started > ANSWER_BY_MS) {
            content.push({ type: "text", text: "(App note: no more lookups this turn. Give your answer now with what you have.)" });
          }
          convo.push({ role: "user", content });
          if (wroteText) send({ type: "break" });
        }
        if (sources.size) send({ type: "sources", items: [...sources.values()].slice(0, 12) });
        send({ type: "done" });
      } catch (err) {
        if (req.signal.aborted) return controller.close();
        const res = errorResponse(err);
        const { error } = (await res.json()) as { error: string };
        send({ type: "error", error });
      }
      controller.close();
    },
  });

  return new Response(body, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
};

export const config: Config = {
  path: "/api/chat",
  method: "POST",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
