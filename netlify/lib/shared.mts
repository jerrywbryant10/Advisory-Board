import Anthropic from "@anthropic-ai/sdk";

export const MODEL = () => Netlify.env.get("ADVISOR_MODEL") || "claude-opus-5-5";

/** Opus 5.5 / Sonnet 5.5 / Fable 5.x support the server-side refusal fallback. */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

let client: Anthropic | undefined;
export function anthropic(): Anthropic {
  const apiKey = Netlify.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) throw new HttpError(500, "Server is missing ANTHROPIC_API_KEY. Add it in Netlify > Site configuration > Environment variables.");
  client ??= new Anthropic({ apiKey, maxRetries: 1, timeout: 55_000 });
  return client;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Optional shared passcode so a public URL can't spend your API credits. */
export function checkAccess(req: Request) {
  const code = Netlify.env.get("APP_ACCESS_CODE");
  if (!code) return;
  if (req.headers.get("x-access-code") !== code) throw new HttpError(401, "Access code required. Enter it in Settings.");
}

export async function readJSON<T>(req: Request, maxBytes = 200_000): Promise<T> {
  if (req.method !== "POST") throw new HttpError(405, "POST only");
  const raw = await req.text();
  if (raw.length > maxBytes) throw new HttpError(413, "Request too large");
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
  if (err instanceof Anthropic.AuthenticationError) return Response.json({ error: "Anthropic API key was rejected." }, { status: 502 });
  if (err instanceof Anthropic.RateLimitError) return Response.json({ error: "The AI service is busy (rate limited). Try again in a minute." }, { status: 429 });
  if (err instanceof Anthropic.APIError) return Response.json({ error: `AI service error (${err.status ?? "network"}).` }, { status: 502 });
  console.error(err);
  return Response.json({ error: "Unexpected server error." }, { status: 500 });
}

// ---------------------------------------------------------------- shared types (mirrored in public/app.js)

export interface Advisor {
  id: string;
  name: string;
  role: string;
  organization_type: string;
  expertise: string[];
  stance: "champion" | "skeptic" | "pragmatist" | "devil's advocate";
  why_on_panel: string;
  opening_take: string;
  suggested_questions: string[];
  evidence_focus: string[];
  color: string;
  /** Nameplate title, e.g. "Chief Nursing Officer". Older boards don't have it. */
  short_title?: string;
  /** Avatar hairstyle; see HAIR_STYLES in public/boardroom.js. Older boards don't have it. */
  hair?: string;
  /** Avatar skin tone and hair colour keys; see public/boardroom.js. Optional. */
  skin?: string;
  hair_color?: string;
  beard?: boolean;
  /** Roster id when the advisor comes from the standing cast (netlify/lib/cast.mts). */
  cast_id?: string;
  /** Military service in plain words; absent for civilians and older boards. */
  military?: string;
}

export interface Board {
  title: string;
  scenario_summary: string;
  key_risks: string[];
  advisors: Advisor[];
}

export const DISCLAIMER =
  "These advisors are AI personas, not real people. Their views are for brainstorming, not legal, medical, financial or regulatory advice. Don't enter patient-identifiable information (PHI).";

// ---------------------------------------------------------------- board discussions ("put it to the board")

export interface RoundReply { advisor_id: string; reply: string }
export interface Round { question: string; replies: RoundReply[]; at?: number }

/** Keep only well-formed recent rounds whose replies belong to this board. Input is untrusted. */
export function cleanRounds(x: unknown, board: Board, max = 4): Round[] {
  if (!Array.isArray(x)) return [];
  const ids = new Set(board.advisors.map((a) => a.id));
  return x.slice(-max).flatMap((r: any) => {
    if (!r || typeof r.question !== "string" || !Array.isArray(r.replies)) return [];
    const replies = r.replies
      .filter((p: any) => p && ids.has(p.advisor_id) && typeof p.reply === "string")
      .slice(0, 4)
      .map((p: any) => ({ advisor_id: p.advisor_id as string, reply: (p.reply as string).slice(0, 1500) }));
    return replies.length ? [{ question: r.question.slice(0, 1000), replies }] : [];
  });
}

/** Board discussions as plain text for a prompt. */
export function roundsText(board: Board, rounds: Round[]): string {
  const name = (id: string) => board.advisors.find((a) => a.id === id)?.name ?? "An advisor";
  return rounds
    .map((r) => `Question to the whole board: ${r.question}\n${r.replies.map((p) => `${name(p.advisor_id)}: ${p.reply}`).join("\n")}`)
    .join("\n\n");
}

/** The user's answers to the Chair's open questions. Input is untrusted. */
export interface ChairAnswer { question: string; answer: string }
export function cleanAnswers(x: unknown, max = 5): ChairAnswer[] {
  if (!Array.isArray(x)) return [];
  return x.slice(-max).flatMap((a: any) =>
    a && typeof a.question === "string" && typeof a.answer === "string" && a.answer.trim()
      ? [{ question: a.question.slice(0, 600), answer: a.answer.trim().slice(0, 3000) }]
      : [],
  );
}
