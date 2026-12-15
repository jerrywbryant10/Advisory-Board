// POST /api/board  { scenario }  ->  Board JSON
// Reads a healthcare business scenario and seats 3-4 advisors from the standing cast (always one veteran).
import type { Config } from "@netlify/functions";
import { CAST, CAST_BY_ID, rosterText, VETERAN_IDS } from "../lib/cast.mts";
import { anthropic, checkAccess, errorResponse, FALLBACK_BETA, HttpError, MODEL, readJSON, type Advisor, type Board } from "../lib/shared.mts";

const PALETTE = ["#2563eb", "#0d9488", "#c2410c", "#7c3aed"];
const CAST_IDS = CAST.map((c) => c.id);
const EVIDENCE = ["federal_register", "cfr", "pubmed", "clinical_trials", "openfda", "npi_registry", "gov_web"];

const seatSchema = (ids: string[], who: string) => ({
  type: "object",
  additionalProperties: false,
  required: ["cast_id", "why_on_panel", "opening_take", "suggested_questions", "evidence_focus"],
  properties: {
    cast_id: { type: "string", enum: ids, description: who },
    why_on_panel: { type: "string", description: "One sentence: what this advisor will pressure-test in this scenario" },
    opening_take: { type: "string", description: "2-3 sentence first reaction to this scenario, in their voice, with one pointed question" },
    suggested_questions: { type: "array", items: { type: "string" }, description: "3 questions the user could ask this advisor" },
    evidence_focus: { type: "array", items: { type: "string", enum: EVIDENCE }, description: "Official sources this advisor leans on" },
  },
});

// The veteran seat is a separate field so every board structurally includes a veteran.
const BOARD_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "scenario_summary", "key_risks", "veteran_seat", "other_seats"],
  properties: {
    title: { type: "string", description: "A 3-7 word name for this scenario" },
    scenario_summary: { type: "string", description: "Two sentences restating the scenario and the decision at stake" },
    key_risks: { type: "array", items: { type: "string" }, description: "3-5 short phrases naming the risks the panel should pressure-test" },
    veteran_seat: seatSchema(VETERAN_IDS, "The roster veteran whose expertise best fits this scenario"),
    other_seats: { type: "array", items: seatSchema(CAST_IDS, "A roster advisor, different from every other seat"), description: "2 or 3 more advisors, all different" },
  },
} as const;

const SYSTEM = `You convene advisory boards that stress-test healthcare business ideas. You pick the board from a standing roster of named advisors, then brief each one on the scenario.

Roster (id: name, role | area | fixed stance | military service | expertise):
${rosterText()}

How to pick:
- Choose the 3 or 4 advisors whose expertise most changes this decision. Match the scenario's real risks: a new building needs facilities, codes and site people; a payment question needs payer and finance people; a veteran-focused idea needs the military and VA advisors.
- veteran_seat must be the veteran who fits best. other_seats holds 2 or 3 more, all different people.
- The board must disagree productively: include at least one skeptic or devil's advocate, and at most one champion. Each advisor's stance is fixed by the roster.
- Choose for the scenario, not by habit; don't default to the same faces.

How to brief:
- Write why_on_panel, opening_take and suggested_questions in each advisor's own voice and lens, about this scenario.
- Opening takes name a specific mechanism (a payment rule, a code requirement, a workflow, a market dynamic), not generic encouragement.
- If the scenario is vague, infer the most plausible US healthcare context and say what you assumed in scenario_summary.
- Write in plain, direct language suitable for reading on a phone.`;

/** When the user hand-picks the board on the cast page: brief exactly those advisors. */
const pickedSchema = (picks: string[]) => ({
  type: "object",
  additionalProperties: false,
  required: ["title", "scenario_summary", "key_risks", "seats"],
  properties: {
    title: BOARD_SCHEMA.properties.title,
    scenario_summary: BOARD_SCHEMA.properties.scenario_summary,
    key_risks: BOARD_SCHEMA.properties.key_risks,
    seats: { type: "array", items: seatSchema(picks, "One of the advisors the user picked"), description: `Exactly one seat for each of: ${picks.join(", ")}` },
  },
});

type Seat = { cast_id: string; why_on_panel: string; opening_take: string; suggested_questions: string[]; evidence_focus: string[] };
type BoardOut = { title: string; scenario_summary: string; key_risks: string[]; veteran_seat: Seat; other_seats: Seat[] };

/** Turn the model's seat picks into full advisors, filling fixed persona fields from the roster. */
function seatAdvisors(out: BoardOut): Advisor[] {
  const seen = new Set<string>();
  const seats = [out.veteran_seat, ...(Array.isArray(out.other_seats) ? out.other_seats : [])].filter((s) => {
    if (!s || !CAST_BY_ID.has(s.cast_id) || seen.has(s.cast_id)) return false;
    seen.add(s.cast_id);
    return true;
  });
  if (seats.length < 2) throw new HttpError(502, "The board came back incomplete. Please try again.");
  return seats.slice(0, 4).map((s, i) => {
    const c = CAST_BY_ID.get(s.cast_id)!;
    return {
      id: c.id,
      cast_id: c.id,
      name: c.name,
      role: c.role,
      short_title: c.short_title,
      organization_type: c.organization_type,
      expertise: c.expertise,
      stance: c.stance,
      military: c.military || undefined,
      hair: c.hair,
      skin: c.skin,
      hair_color: c.hair_color,
      beard: c.beard || undefined,
      color: PALETTE[i % PALETTE.length],
      why_on_panel: String(s.why_on_panel ?? ""),
      opening_take: String(s.opening_take ?? ""),
      suggested_questions: Array.isArray(s.suggested_questions) ? s.suggested_questions.slice(0, 4) : [],
      evidence_focus: Array.isArray(s.evidence_focus) ? s.evidence_focus.filter((e) => EVIDENCE.includes(e)) : [],
    };
  });
}

export default async (req: Request) => {
  try {
    checkAccess(req);
    const { scenario, picks: rawPicks } = await readJSON<{ scenario?: string; picks?: unknown }>(req, 20_000);
    const picks = Array.isArray(rawPicks) ? [...new Set(rawPicks.filter((p): p is string => typeof p === "string" && CAST_BY_ID.has(p)))].slice(0, 4) : [];
    if (Array.isArray(rawPicks) && rawPicks.length && picks.length < 2) throw new HttpError(400, "Pick 2 to 4 advisors from the cast.");
    const text = typeof scenario === "string" ? scenario.trim() : "";
    if (text.length < 15) throw new HttpError(400, "Describe the scenario in at least a sentence.");
    if (text.length > 6000) throw new HttpError(400, "Please keep the scenario under 6,000 characters.");

    const stream = anthropic().beta.messages.stream({
      model: MODEL(),
      max_tokens: 8000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: picks.length ? pickedSchema(picks) : BOARD_SCHEMA } },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{
        role: "user",
        content: `Scenario:\n"""\n${text}\n"""${picks.length ? `\n\nThe user hand-picked this board, so skip the picking rules and brief exactly these advisors, one seat each: ${picks.join(", ")}.` : ""}`,
      }],
    });
    const msg = await stream.finalMessage();

    if (msg.stop_reason === "refusal") throw new HttpError(422, "The AI declined to build a board for this scenario. Try rephrasing it.");
    if (msg.stop_reason === "max_tokens") throw new HttpError(502, "The board came back incomplete. Please try again.");
    const out = msg.content.find((b) => b.type === "text");
    if (!out || out.type !== "text") throw new HttpError(502, "No board was returned. Please try again.");

    const parsed = JSON.parse(out.text);
    const raw: BoardOut = picks.length
      ? { ...parsed, veteran_seat: parsed.seats?.[0], other_seats: (parsed.seats ?? []).slice(1) }
      : parsed;
    // Keep a hand-picked board in the user's order.
    if (picks.length) {
      const all = [raw.veteran_seat, ...raw.other_seats].filter(Boolean).sort((a, b) => picks.indexOf(a.cast_id) - picks.indexOf(b.cast_id));
      raw.veteran_seat = all[0];
      raw.other_seats = all.slice(1);
    }
    const board: Board = {
      title: String(raw.title ?? "").slice(0, 200),
      scenario_summary: String(raw.scenario_summary ?? ""),
      key_risks: Array.isArray(raw.key_risks) ? raw.key_risks.slice(0, 6) : [],
      advisors: seatAdvisors(raw),
    };
    return Response.json(board);
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = {
  path: "/api/board",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
