// Share links: the whole board (and optionally its chats) travels inside the URL fragment
// (#/s/<payload>). Browsers never send the fragment to a server, so nothing is stored online.
// Format: "<v>.<base64url>" — v1 = deflate-raw compressed JSON, v0 = plain JSON (no CompressionStream).

const MAX_URL = 16000; // stays well inside what messaging apps and browsers handle
const STANCES = ["champion", "skeptic", "pragmatist", "devil's advocate"];
const PALETTE = ["#2563eb", "#0d9488", "#c2410c", "#7c3aed"];
const HAIRS = ["long", "bob", "ponytail", "bun", "curly", "side_part", "short", "locs", "locs_up"];
const SKINS = ["light", "fair", "medium", "brown", "deep"];
const HAIR_COLORS = ["black", "dark_brown", "auburn", "blonde", "gray"];

const canZip = typeof CompressionStream === "function" && typeof DecompressionStream === "function";

function toB64url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

async function pack(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  return canZip ? `1.${toB64url(await pipe(raw, new CompressionStream("deflate-raw")))}` : `0.${toB64url(raw)}`;
}
async function unpack(payload) {
  const [v, data] = payload.split(".");
  if (!data || !/^[A-Za-z0-9_-]+$/.test(data) || data.length > 200000) throw new Error("bad link");
  let bytes = fromB64url(data);
  if (v === "1") {
    if (!canZip) throw new Error("This browser can't open compressed share links. Try an up-to-date browser.");
    bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  } else if (v !== "0") throw new Error("bad link");
  if (bytes.length > 600000) throw new Error("bad link");
  return JSON.parse(new TextDecoder().decode(bytes));
}

/**
 * Build a share URL for a saved board. Chats are dropped if they'd make the link too long.
 * Returns { url, withChats, droppedChats }.
 */
export async function shareUrl(entry, { withChats = true } = {}) {
  const base = `${location.origin}${location.pathname}#/s/`;
  const body = {
    id: entry.id, createdAt: entry.createdAt, scenario: entry.scenario, board: entry.board,
    ...(entry.verdict ? { verdict: entry.verdict } : {}),
    ...(entry.rounds?.length ? { rounds: entry.rounds } : {}),
    ...(entry.chairAnswers?.length ? { chairAnswers: entry.chairAnswers } : {}),
  };
  if (withChats && Object.values(entry.chats ?? {}).some((c) => c.length)) {
    const url = base + (await pack({ ...body, chats: entry.chats }));
    if (url.length <= MAX_URL) return { url, withChats: true, droppedChats: false };
    return { url: base + (await pack(body)), withChats: false, droppedChats: true };
  }
  return { url: base + (await pack(body)), withChats: false, droppedChats: false };
}

// ---------------------------------------------------------------- validation
// A share link is untrusted input: anyone can hand-craft one. Keep only known fields,
// cap every length, and only allow safe colours, ids and http(s) links.
const str = (v, max, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);
const strs = (v, n, max) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, n).map((x) => x.slice(0, max)) : []);
const need = (ok) => { if (!ok) throw new Error("bad link"); };

function cleanBoard(b) {
  need(b && typeof b === "object" && Array.isArray(b.advisors));
  const seen = new Set();
  const advisors = b.advisors.slice(0, 4).map((a, i) => {
    need(a && typeof a === "object");
    let id = str(a.id, 64);
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || seen.has(id)) id = `a${i + 1}`;
    seen.add(id);
    return {
      id,
      name: str(a.name, 120, `Advisor ${i + 1}`),
      role: str(a.role, 200),
      organization_type: str(a.organization_type, 200),
      expertise: strs(a.expertise, 10, 120),
      stance: STANCES.includes(a.stance) ? a.stance : "pragmatist",
      why_on_panel: str(a.why_on_panel, 1500),
      opening_take: str(a.opening_take, 3000),
      suggested_questions: strs(a.suggested_questions, 6, 300),
      evidence_focus: strs(a.evidence_focus, 10, 120),
      color: /^#[0-9a-fA-F]{6}$/.test(a.color) ? a.color : PALETTE[i % PALETTE.length],
      ...(typeof a.short_title === "string" && a.short_title.trim() ? { short_title: a.short_title.trim().slice(0, 40) } : {}),
      ...(HAIRS.includes(a.hair) ? { hair: a.hair } : {}),
      ...(SKINS.includes(a.skin) ? { skin: a.skin } : {}),
      ...(HAIR_COLORS.includes(a.hair_color) ? { hair_color: a.hair_color } : {}),
      ...(a.beard === true ? { beard: true } : {}),
      ...(typeof a.cast_id === "string" && /^[a-z0-9-]{1,40}$/.test(a.cast_id) ? { cast_id: a.cast_id } : {}),
      ...(typeof a.military === "string" && a.military.trim() ? { military: a.military.trim().slice(0, 200) } : {}),
    };
  });
  need(advisors.length > 0);
  return {
    title: str(b.title, 200, "Shared board"),
    scenario_summary: str(b.scenario_summary, 2000),
    key_risks: strs(b.key_risks, 8, 300),
    advisors,
  };
}

function cleanSources(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 20).flatMap((s) => {
    const url = str(s?.url, 2000);
    if (!/^https?:\/\//i.test(url)) return [];
    return [{ title: str(s.title, 300, url), url, source: str(s.source, 100), detail: str(s.detail, 300) }];
  });
}

function cleanChats(chats, ids) {
  const out = {};
  if (!chats || typeof chats !== "object") return out;
  for (const id of ids) {
    if (!Array.isArray(chats[id])) continue;
    out[id] = chats[id].slice(0, 200).flatMap((m) => {
      if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return [];
      const msg = { role: m.role, content: m.content.slice(0, 20000) };
      if (m.role === "assistant") msg.sources = cleanSources(m.sources);
      return [msg];
    });
  }
  return out;
}

const DECISIONS = ["go", "test first", "no-go"];
function cleanVerdict(v, advisorCount) {
  if (!v || typeof v !== "object" || !DECISIONS.includes(v.decision)) return undefined;
  const n = Number.isInteger(v.advisors_talked_to) ? Math.min(Math.max(v.advisors_talked_to, 0), advisorCount) : 0;
  return {
    decision: v.decision,
    headline: str(v.headline, 500),
    reasoning: str(v.reasoning, 2000),
    agreements: strs(v.agreements, 3, 600),
    disagreements: strs(v.disagreements, 3, 600),
    next_steps: strs(v.next_steps, 3, 600),
    open_question: str(v.open_question, 600),
    advisors_talked_to: n,
    at: Number.isFinite(v.at) ? v.at : Date.now(),
    turns: Number.isInteger(v.turns) && v.turns >= 0 ? v.turns : 0,
  };
}

function cleanRounds(list, ids) {
  if (!Array.isArray(list)) return [];
  return list.slice(-6).flatMap((r) => {
    if (!r || typeof r.question !== "string" || !Array.isArray(r.replies)) return [];
    const replies = r.replies.filter((p) => p && ids.includes(p.advisor_id) && typeof p.reply === "string").slice(0, 4)
      .map((p) => ({ advisor_id: p.advisor_id, reply: p.reply.slice(0, 1500) }));
    return replies.length ? [{ question: r.question.slice(0, 1000), replies, at: Number.isFinite(r.at) ? r.at : Date.now() }] : [];
  });
}
function cleanAnswers(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(-5).flatMap((a) => a && typeof a.question === "string" && typeof a.answer === "string" && a.answer.trim()
    ? [{ question: a.question.slice(0, 600), answer: a.answer.slice(0, 3000), at: Number.isFinite(a.at) ? a.at : Date.now() }] : []);
}

/** Decode and validate a #/s/ payload into a board entry. Throws on anything malformed. */
export async function readShare(payload) {
  let data;
  try { data = await unpack(payload); } catch (e) { throw new Error(e.message.includes("browser") ? e.message : "This share link is damaged or incomplete."); }
  try {
    need(data && typeof data === "object");
    const board = cleanBoard(data.board);
    const id = /^[a-z0-9]{6,24}$/.test(data.id) ? data.id : null;
    const createdAt = Number.isFinite(data.createdAt) ? data.createdAt : Date.now();
    const entry = { id, createdAt, scenario: str(data.scenario, 6000), board, chats: cleanChats(data.chats, board.advisors.map((a) => a.id)) };
    const verdict = cleanVerdict(data.verdict, board.advisors.length);
    if (verdict) entry.verdict = verdict;
    const ids = board.advisors.map((a) => a.id);
    const rounds = cleanRounds(data.rounds, ids);
    if (rounds.length) entry.rounds = rounds;
    const answers = cleanAnswers(data.chairAnswers);
    if (answers.length) entry.chairAnswers = answers;
    return entry;
  } catch {
    throw new Error("This share link is damaged or incomplete.");
  }
}
