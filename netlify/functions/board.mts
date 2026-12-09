// POST /api/board  { scenario }  ->  Board JSON
// Reads a healthcare business scenario and assembles a 3-4 person advisory panel.
import type { Config } from "@netlify/functions";
import { anthropic, checkAccess, errorResponse, FALLBACK_BETA, HttpError, MODEL, readJSON, type Board } from "../lib/shared.mts";

const PALETTE = ["#2563eb", "#0d9488", "#c2410c", "#7c3aed"];
// Must match HAIR_STYLES in public/boardroom.js.
const HAIR_STYLES = ["long", "bob", "ponytail", "bun", "curly", "side_part", "short"] as const;

const BOARD_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "scenario_summary", "key_risks", "advisors"],
  properties: {
    title: { type: "string", description: "A 3-7 word name for this scenario" },
    scenario_summary: { type: "string", description: "Two sentences restating the scenario and the decision at stake" },
    key_risks: { type: "array", items: { type: "string" }, description: "3-5 short phrases naming the risks the panel should pressure-test" },
    advisors: {
      type: "array",
      description: "Exactly 3 or 4 advisors",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "short_title", "role", "organization_type", "expertise", "stance", "why_on_panel", "opening_take", "suggested_questions", "evidence_focus", "hair"],
        properties: {
          name: { type: "string", description: "Fictional full name" },
          short_title: { type: "string", description: "Nameplate title, 2-4 words, no organization, e.g. 'Chief Nursing Officer', 'Regulatory Attorney', 'Former CFO'" },
          role: { type: "string", description: "Job title, e.g. 'Former CFO, regional health system'" },
          organization_type: { type: "string" },
          expertise: { type: "array", items: { type: "string" }, description: "3-4 short areas of expertise" },
          stance: { type: "string", enum: ["champion", "skeptic", "pragmatist", "devil's advocate"] },
          why_on_panel: { type: "string", description: "One sentence: what this person will pressure-test" },
          opening_take: { type: "string", description: "2-3 sentence first reaction, in their voice, with one pointed question" },
          suggested_questions: { type: "array", items: { type: "string" }, description: "3 questions the user could ask this advisor" },
          evidence_focus: {
            type: "array",
            items: { type: "string", enum: ["federal_register", "cfr", "pubmed", "clinical_trials", "openfda", "npi_registry", "gov_web"] },
            description: "Official sources this advisor leans on",
          },
          hair: {
            type: "string",
            enum: [...HAIR_STYLES],
            description: "Hairstyle for this advisor's cartoon avatar, fitting the person you imagined",
          },
        },
      },
    },
  },
} as const;

const SYSTEM = `You assemble advisory boards that stress-test healthcare business ideas.

Given a scenario, pick the 3-4 perspectives that would most change the decision. Draw from roles such as: health-system CFO or revenue-cycle leader, payer/reimbursement strategist (Medicare, Medicaid, commercial), healthcare regulatory or compliance attorney (HIPAA, Stark/AKS, FDA, state licensure), CMIO or clinical operations leader, frontline clinician, patient advocate or health-equity lead, digital-health investor or operator, supply chain or pharma market-access lead, public-health official. Choose for the scenario, not by habit.

Rules:
- The panel must disagree productively: include at least one skeptic or devil's advocate, and no more than one champion.
- Make each advisor concrete and senior, with a distinct lens. Names are fictional; never use real people.
- Opening takes name a specific mechanism (a payment rule, a workflow, a market dynamic), not generic encouragement.
- If the scenario is vague, infer the most plausible US healthcare context and say what you assumed in scenario_summary.
- Write in plain, direct language suitable for reading on a phone.
- Each advisor appears as a cartoon character at a boardroom table: give a short nameplate title (short_title) and pick a hairstyle (hair) that fits the person you imagined.`;

export default async (req: Request) => {
  try {
    checkAccess(req);
    const { scenario } = await readJSON<{ scenario?: string }>(req, 20_000);
    const text = typeof scenario === "string" ? scenario.trim() : "";
    if (text.length < 15) throw new HttpError(400, "Describe the scenario in at least a sentence.");
    if (text.length > 6000) throw new HttpError(400, "Please keep the scenario under 6,000 characters.");

    const stream = anthropic().beta.messages.stream({
      model: MODEL(),
      max_tokens: 8000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: BOARD_SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: `Scenario:\n"""\n${text}\n"""` }],
    });
    const msg = await stream.finalMessage();

    if (msg.stop_reason === "refusal") throw new HttpError(422, "The AI declined to build a board for this scenario. Try rephrasing it.");
    if (msg.stop_reason === "max_tokens") throw new HttpError(502, "The board came back incomplete. Please try again.");
    const out = msg.content.find((b) => b.type === "text");
    if (!out || out.type !== "text") throw new HttpError(502, "No board was returned. Please try again.");

    const board = JSON.parse(out.text) as Board;
    board.advisors = board.advisors.slice(0, 4).map((a, i) => ({
      ...a,
      id: `a${i + 1}-${a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
      color: PALETTE[i % PALETTE.length],
      short_title: typeof a.short_title === "string" ? a.short_title.trim().slice(0, 40) : undefined,
      hair: HAIR_STYLES.includes(a.hair as (typeof HAIR_STYLES)[number]) ? a.hair : undefined,
    }));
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
