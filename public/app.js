// Advisory Board — client. No build step: plain ES modules.
import { boardroom, character, shortTitle, HAIR_STYLES, hairLabel, hairOf } from "./boardroom.js";
import { shareUrl, readShare } from "./share.js";

// LAT brand pieces: the "network" line art from the LAT deck, and the footer.
const NET = `<svg class="net" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <g stroke="#56cbbd" stroke-width=".6" opacity=".55" fill="none">
    <path d="M0 40L60 18L120 52L190 20L250 46L320 12M60 18L80 90L120 52M190 20L220 100L250 46M80 90L150 130L220 100L290 150M0 120L80 90M290 150L320 96L250 46"/>
  </g>
  <g fill="#c8a860">${[[60,18],[120,52],[190,20],[250,46],[80,90],[220,100],[150,130],[290,150],[320,96]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.8"/>`).join("")}</g>
</svg>`;
const FOOTER = `<footer class="brand-footer"><img src="/icons/lat-mark.svg" alt="">
  <span>A <strong>Leadership Action Team Consulting Group</strong> tool. Veteran-owned.</span></footer>`;

const $ = (sel, el = document) => el.querySelector(sel);
const app = $("#app");

// ------------------------------------------------------------ storage (this device only)
const KEY = "ab.boards.v1";
const CODE_KEY = "ab.accessCode";
const store = {
  all() {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
  },
  save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { console.warn("Could not save", e); }
  },
  get(id) { return this.all().find((b) => b.id === id); },
  put(entry) {
    const list = this.all().filter((b) => b.id !== entry.id);
    list.unshift(entry);
    this.save(list.slice(0, 30));
  },
  code() { try { return localStorage.getItem(CODE_KEY) ?? ""; } catch { return ""; } },
  setCode(v) { try { localStorage.setItem(CODE_KEY, v); } catch {} },
};

const EXAMPLES = [
  // [short chip label, full scenario]
  ["RPM for Medicare patients", "Our 12-clinic primary care group wants to launch remote patient monitoring for hypertension and CHF patients on Medicare. Is it worth it?"],
  ["Rural hospital closing L&D", "A rural critical access hospital is considering closing its labor & delivery unit and partnering with a regional system for OB transfers."],
  ["AI prior-auth startup", "We're a startup building an AI tool that drafts prior authorization requests for orthopedic practices. Should we sell to practices or payers?"],
  ["Hospital-at-home launch", "A health system wants to open a hospital-at-home program for COPD and cellulitis in a metro market. What could sink it?"],
];

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const firstName = (name) => name.split(/\s+/).find((w) => !/^(dr|mr|ms|mrs|prof|pastor)\.?$/i.test(w)) ?? name;
const face = (a, cls = "") => `<div class="face ${cls}" style="--c:${esc(a.color)}" aria-hidden="true">${character(a, { headOnly: true })}</div>`;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Tiny, safe markdown: escapes first, then bold/italic/code/lists/paragraphs. */
function md(src) {
  const inline = (t) =>
    esc(t)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])[*_](?!\s)(.+?)(?<!\s)[*_](?=[\s).,;:!?]|$)/g, "$1<em>$2</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  const out = [];
  let list = null;
  const flush = () => { if (list) { out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`); list = null; } };
  for (const block of src.split(/\n{2,}/)) {
    for (const line of block.split("\n")) {
      const ul = line.match(/^\s*[-*•]\s+(.*)/);
      const ol = line.match(/^\s*\d+[.)]\s+(.*)/);
      if (ul || ol) {
        const tag = ul ? "ul" : "ol";
        if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; }
        list.items.push((ul || ol)[1]);
      } else if (line.trim()) {
        flush();
        const h = line.match(/^#{1,6}\s+(.*)/);
        out.push(h ? `<p><strong>${inline(h[1])}</strong></p>` : `<p>${inline(line)}</p>`);
      }
    }
    flush();
  }
  return out.join("");
}

// ------------------------------------------------------------ where an answer came from
// Every lookup source is free, official and public. Plain-words labels for each.
const SOURCE_KINDS = [
  [/^federal register/i, "Federal Register", "federal rules and notices"],
  [/^ecfr/i, "eCFR", "current federal regulations"],
  [/^pubmed/i, "PubMed", "published medical research"],
  [/^clinicaltrials/i, "ClinicalTrials.gov", "clinical trials registry"],
  [/^openfda/i, "openFDA", "FDA data"],
  [/nppes|npi/i, "NPI Registry", "national provider registry (CMS)"],
];
function sourceKind(src) {
  const s = String(src ?? "");
  for (const [re, name, what] of SOURCE_KINDS) if (re.test(s)) return { name, what };
  return { name: s || "Official website", what: /\.gov$|\.gov\b/i.test(s) ? "official government website" : "official website" };
}

/** The "Where this came from" footer under an advisor's answer. */
function provenance(items, advisor) {
  const who = esc(firstName(advisor.name));
  if (!items?.length) {
    return `<p class="provenance-note">From ${who}'s experience. Nothing was looked up for this answer, so check key facts before relying on them.</p>`;
  }
  const kinds = [];
  for (const it of items) {
    const k = sourceKind(it.source);
    if (!kinds.some((x) => x.name === k.name)) kinds.push(k);
  }
  return `<div class="provenance">
    <p class="provenance-head">Where this came from</p>
    <ul class="provenance-kinds">${kinds.map((k) => `<li><strong>${esc(k.name)}</strong> <span>${esc(k.what)}</span></li>`).join("")}</ul>
    <details class="sources"><summary>See the ${items.length} source${items.length === 1 ? "" : "s"}</summary><ol>${items.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a><br><span class="src">${esc(sourceKind(s.source).name)}${s.detail ? " · " + esc(s.detail) : ""}</span></li>`).join("")}</ol></details>
    <p class="provenance-note">Free, official public sources. ${who} summarizes them; open the links to confirm.</p>
  </div>`;
}

// ------------------------------------------------------------ API
async function api(path, body, { stream = false, signal } = {}) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", "x-access-code": store.code() },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { msg = (await res.json()).error ?? msg; } catch {}
    if (res.status === 401) openSettings();
    throw new Error(msg);
  }
  return stream ? res : res.json();
}

async function* ndjson(res) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) yield JSON.parse(line);
    }
  }
  if (buf.trim()) yield JSON.parse(buf);
}

// ------------------------------------------------------------ chrome
function setChrome({ title = "Advisory Board", back = null, chat = false } = {}) {
  $("#topTitle").textContent = title;
  document.title = title === "Advisory Board" ? title : `${title} · Advisory Board`;
  const b = $("#backBtn");
  b.hidden = !back;
  b.onclick = back ? () => (location.hash = back) : null;
  document.body.classList.toggle("chat-mode", chat);
}

// ------------------------------------------------------------ views
function viewHome() {
  setChrome();
  const recent = store.all();
  app.innerHTML = `
    <section class="stack">
      <div class="hero">
        ${NET}
        <p class="eyebrow">Your leadership action team, on demand</p>
        <h1>Stress-test a healthcare idea, <em>together.</em></h1>
        <p>Describe a scenario or challenge. We'll seat a board of 3–4 advisors with different lenses. Question each one, backed by official sources.</p>
      </div>
      <form class="card composer-card stack" id="scenarioForm">
        <label for="scenario" class="small muted">Your scenario</label>
        <textarea id="scenario" name="scenario" required minlength="15" maxlength="6000"
          placeholder="e.g. Our ASC wants to add total joint replacements now that Medicare covers them outpatient. What are we missing?"></textarea>
        <div id="pickedRow"></div>
        <div class="chips" id="examples">${EXAMPLES.map(([label], i) => `<button type="button" class="chip" data-i="${i}">${esc(label)}</button>`).join("")}</div>
        <div id="formError"></div>
        <button class="btn block" id="buildBtn">Build my board</button>
      </form>
      <a class="card cast-link" href="#/cast"><strong>Meet the cast</strong><span class="small muted">30 advisors, 18 of them veterans, led by Colonel (Ret.) Evelyn Grant. Browse them or pick your own board.</span></a>
      ${recent.length ? `
      <h2 style="margin-top:28px">Your boards</h2>
      <ul class="recent">${recent.map((r) => `
        <li><a href="#/b/${r.id}"><div class="card">
          <div class="title">${esc(r.board.title)}</div>
          <div class="small muted">${r.board.advisors.map((a) => esc(a.name)).join(" · ")}</div>
          <div class="small muted">${new Date(r.createdAt).toLocaleDateString()}</div>
        </div></a></li>`).join("")}</ul>` : ""}
      <p class="disclaimer">Advisors are AI personas, not real people. Use them for brainstorming, not legal, medical or financial advice. Don't enter patient-identifiable information.</p>
      ${FOOTER}
    </section>`;

  const ta = $("#scenario");
  const showPicks = async () => {
    const list = picks.get();
    const row = $("#pickedRow");
    if (!row) return;
    if (!list.length) { row.innerHTML = ""; $("#buildBtn").textContent = "Build my board"; return; }
    let names = list;
    try { const d = await loadCast(); names = list.map((id) => d.cast.find((c) => c.id === id)?.name ?? id); } catch {}
    row.innerHTML = `<div class="picked"><span class="small muted">Your hand-picked board:</span> ${names.map((n) => `<span class="tag">${esc(n)}</span>`).join(" ")}
      <a class="small" href="#/cast">Change</a> <button type="button" class="linkish small" id="unpick">Let the app choose instead</button></div>`;
    $("#buildBtn").textContent = "Build my board with them";
    $("#unpick").onclick = () => { picks.set([]); showPicks(); };
  };
  showPicks();
  $("#examples").onclick = (e) => {
    const btn = e.target.closest("[data-i]");
    if (btn) { ta.value = EXAMPLES[+btn.dataset.i][1]; ta.focus(); }
  };
  $("#scenarioForm").onsubmit = async (e) => {
    e.preventDefault();
    const scenario = ta.value.trim();
    if (scenario.length < 15) { $("#formError").innerHTML = `<p class="error">Add a bit more detail (at least a sentence).</p>`; return; }
    if (!navigator.onLine) { $("#formError").innerHTML = `<p class="error">You're offline. Connect to build a board.</p>`; return; }
    viewBuilding();
    try {
      const chosen = picks.get();
      const board = await api("/api/board", chosen.length >= 2 ? { scenario, picks: chosen } : { scenario });
      picks.set([]);
      const entry = { id: uid(), createdAt: Date.now(), scenario, board, chats: {} };
      store.put(entry);
      location.hash = `#/b/${entry.id}`;
    } catch (err) {
      viewHome();
      $("#scenario").value = scenario;
      $("#formError").innerHTML = `<p class="error">${esc(err.message)}</p>`;
    }
  };
}

function viewBuilding() {
  setChrome({ title: "Seating your board…" });
  const lines = ["Reading your scenario", "Choosing the perspectives that matter", "Briefing each advisor"];
  app.innerHTML = `<div class="building"><div class="pulse"><i></i><i></i><i></i><i></i></div><p id="buildLine">${lines[0]}…</p><p class="small muted">This usually takes 10–30 seconds.</p></div>`;
  let i = 0;
  const t = setInterval(() => {
    const el = $("#buildLine");
    if (!el) return clearInterval(t);
    el.textContent = lines[Math.min(++i, lines.length - 1)] + "…";
  }, 4000);
}

function viewBoard(entry) {
  const { board } = entry;
  setChrome({ title: board.title, back: "#/" });
  const chatCounts = Object.fromEntries(board.advisors.map((a) => [a.id, (entry.chats[a.id] ?? []).filter((m) => m.role === "user").length]));
  app.innerHTML = `
    <section>
      <h1 class="board-title">${esc(board.title)}</h1>
      ${boardroom(entry, { chatCounts })}
      <p class="room-hint small muted">Tap a board member to talk. Tap Colonel Grant for the agenda and her verdict. Scroll down to ask the whole board at once.</p>
      <p>${esc(board.scenario_summary)}</p>
      <div class="risks" aria-label="Risks to pressure-test">${board.key_risks.map((r) => `<span>${esc(r)}</span>`).join("")}</div>
      <details class="card" style="margin-top:20px"><summary class="small muted">Your original scenario</summary><p style="white-space:pre-wrap">${esc(entry.scenario)}</p></details>
      <h2 style="margin-top:24px">Meet the board</h2>
      <div class="advisors">${board.advisors.map((a) => {
        const n = (entry.chats[a.id] ?? []).filter((m) => m.role === "user").length;
        return `
        <article class="card advisor" style="--c:${esc(a.color)}">
          <header>
            ${face(a)}
            <div><h3>${esc(a.name)}</h3><div class="role">${esc(a.role)}</div>${a.military ? `<div class="vet">★ ${esc(a.military)}</div>` : ""}</div>
          </header>
          <div class="row" style="justify-content:flex-start"><span class="tag">${esc(a.stance)}</span>
            <button type="button" class="restyle" data-restyle="${esc(a.id)}" aria-label="Change ${esc(firstName(a.name))}'s look">Change look</button></div>
          <h4 class="card-label">Why ${esc(firstName(a.name))}'s here</h4>
          <p class="small muted" style="margin:0">${esc(a.why_on_panel)}</p>
          <h4 class="card-label">${esc(firstName(a.name))}'s first take on your idea</h4>
          <blockquote>${md(a.opening_take)}</blockquote>
          <a class="btn ${n ? "ghost" : ""}" href="#/b/${entry.id}/${a.id}">${n ? `Continue with ${esc(firstName(a.name))} (${n})` : `Talk to ${esc(firstName(a.name))}`}</a>
        </article>`;
      }).join("")}</div>
      <section class="card roundtable" id="roundtable" aria-labelledby="rtTitle">${roundtableHtml(entry)}</section>
      <section class="card verdict" id="verdict" aria-labelledby="verdictTitle">${verdictHtml(entry)}</section>
      <dialog id="agenda" aria-labelledby="agendaTitle">
        <form method="dialog" class="sheet">
          <p class="tag" style="align-self:flex-start">Colonel (Ret.) Evelyn Grant, Board Chair</p>
          <h2 id="agendaTitle" tabindex="-1" autofocus>Today's agenda: ${esc(board.title)}</h2>
          <p>${esc(board.scenario_summary)}</p>
          <p class="small muted" style="margin:0">On the table:</p>
          <ol class="agenda">${board.key_risks.map((r) => `<li>${esc(r)}</li>`).join("")}</ol>
          <p class="small muted">Around the table: ${board.advisors.map((a) => `${esc(a.name)}, ${esc(shortTitle(a))}`).join("; ")}.</p>
          <div class="row">
            <button class="btn ghost">Back to the table</button>
            <button type="button" class="btn" id="agendaVerdict">${entry.verdict ? "See the verdict" : "Get the verdict"}</button>
          </div>
        </form>
      </dialog>
      <dialog id="shareDlg" aria-labelledby="shareTitle">
        <form method="dialog" class="sheet">
          <h2 id="shareTitle" tabindex="-1" autofocus>Share this board</h2>
          <p class="small muted" style="margin:0">Open the link on your phone, tablet or another computer to get a copy of this board there. The board travels inside the link itself. Nothing is uploaded or stored online.</p>
          <label class="check" id="shareChatsRow"><input type="checkbox" id="shareChats" checked> Include my chats</label>
          <p class="small" id="shareNote" hidden></p>
          <p class="small warn">Anyone with the link can read the board and any chats you include, and a link can't be taken back. Don't share anything confidential or patient-identifiable.</p>
          <input class="share-field" id="shareField" readonly aria-label="Share link" hidden>
          <div class="row">
            <button class="btn ghost" value="close">Close</button>
            <button type="button" class="btn" id="shareGo" disabled>Preparing…</button>
          </div>
        </form>
      </dialog>
      <div class="row" style="margin-top:16px">
        <button class="btn" id="shareBoard" type="button">Share board</button>
        <a class="btn ghost" href="#/">New scenario</a>
        <button class="btn ghost danger" id="deleteBoard">Delete board</button>
      </div>
    </section>`;
  $("#chairSeat").onclick = () => $("#agenda").showModal();
  $("#agendaVerdict").onclick = () => {
    $("#agenda").close();
    $("#verdict").scrollIntoView({ behavior: "smooth", block: "start" });
    if (!(store.get(entry.id) ?? entry).verdict) $("#verdictGo")?.click();
  };
  wireRoundtable(entry);
  wireVerdict(entry);
  wireShare(entry);
  // Change look: cycle an advisor's hairstyle and keep it on this device (and in share links).
  app.querySelectorAll("[data-restyle]").forEach((btn) => {
    btn.onclick = () => {
      const fresh = store.get(entry.id) ?? entry;
      const a = fresh.board.advisors.find((x) => x.id === btn.dataset.restyle);
      if (!a) return;
      a.hair = HAIR_STYLES[(HAIR_STYLES.indexOf(hairOf(a)) + 1) % HAIR_STYLES.length];
      store.put(fresh);
      viewBoard(fresh);
      const again = app.querySelector(`[data-restyle="${CSS.escape(a.id)}"]`);
      again?.focus({ preventScroll: true });
      toast(`${firstName(a.name)}: ${hairLabel(a.hair)}`);
    };
  });
  $("#deleteBoard").onclick = () => {
    if (!confirm("Delete this board and its chats from this device?")) return;
    store.save(store.all().filter((b) => b.id !== entry.id));
    location.hash = "#/";
  };
}

// ------------------------------------------------------------ the Chair's verdict
const CHAIR_FACE = `<div class="face" style="--c:#1f2a44" aria-hidden="true">${character({ name: "Evelyn Grant", role: "Board chair", stance: "pragmatist", color: "#1f2a44", military: "Army" }, { headOnly: true })}</div>`;
/** Everything the user has told the board; the verdict is "stale" when this changes. */
const progress = (entry) =>
  Object.values(entry.chats ?? {}).reduce((n, c) => n + c.filter((m) => m.role === "user").length, 0) + (entry.rounds?.length ?? 0) + (entry.chairAnswers?.length ?? 0);
const plainChats = (entry) => Object.fromEntries(Object.entries(entry.chats ?? {}).map(([id, c]) => [id, c.map(({ role, content }) => ({ role, content }))]));

function verdictHtml(entry, { busy = false, error = "" } = {}) {
  const v = entry.verdict;
  const head = `<header class="verdict-head">${CHAIR_FACE}<div><h2 id="verdictTitle" tabindex="-1">The Chair's verdict</h2><div class="small muted">Colonel (Ret.) Evelyn Grant</div></div></header>`;
  const err = error ? `<p class="error">${esc(error)}</p>` : "";
  if (busy) return `${head}<p class="verdict-busy" role="status">Colonel Grant is weighing the board…</p>`;
  if (!v) {
    return `${head}<p class="small muted" style="margin:0">When you've heard from the board, Colonel Grant closes the meeting: go, test first, or no-go, with your next three steps. Talk to a few advisors first for a sharper verdict.</p>
      ${err}<button type="button" class="btn" id="verdictGo">Ask for the verdict</button>`;
  }
  const list = (items, tag = "ul") => items.length ? `<${tag}>${items.map((x) => `<li>${md(x)}</li>`).join("")}</${tag}>` : "";
  const stale = progress(entry) !== v.turns;
  const basis = v.advisors_talked_to ? `Based on your chats with ${v.advisors_talked_to} of ${entry.board.advisors.length} advisors` : "Based on first takes only";
  const answered = (entry.chairAnswers ?? []).filter((a) => a.question === v.open_question).at(-1);
  const answerBox = v.open_question ? `
    <h4 class="card-label">Answer this before you decide</h4><blockquote>${md(v.open_question)}</blockquote>
    ${answered ? `<p class="small"><strong>Your answer:</strong> ${esc(answered.answer)}</p>` : `
    <form class="answer-form" id="answerForm">
      <label class="small muted" for="chairAnswer">Your answer to Colonel Grant</label>
      <textarea id="chairAnswer" rows="3" maxlength="3000" placeholder="Answer in a sentence or two, and she'll update her verdict."></textarea>
      <button class="btn" id="answerGo">Answer and update the verdict</button>
    </form>`}` : "";
  return `${head}
    <p class="decision decision-${esc(v.decision.replace(/\s+/g, "-"))}">${esc(v.decision)}</p>
    <p class="verdict-headline">${esc(v.headline)}</p>
    ${md(v.reasoning)}
    ${v.agreements.length ? `<h4 class="card-label">Where the board agrees</h4>${list(v.agreements)}` : ""}
    ${v.disagreements.length ? `<h4 class="card-label">Where they disagree</h4>${list(v.disagreements)}` : ""}
    ${v.next_steps.length ? `<h4 class="card-label">Your next three steps</h4>${list(v.next_steps, "ol")}` : ""}
    ${answerBox}
    <p class="small muted" style="margin:0">${basis} · ${esc(new Date(v.at).toLocaleDateString())}. Built from what the board told you, so the sources are in each advisor's chat. A brainstorming verdict from an AI persona, not professional advice.</p>
    ${err}<button type="button" class="btn ${stale ? "" : "ghost"}" id="verdictGo">${stale ? "Update the verdict with your latest input" : "Ask again"}</button>`;
}

function wireVerdict(entry) {
  const box = $("#verdict");
  const go = async () => {
    const fresh = store.get(entry.id) ?? entry;
    if (!navigator.onLine) { box.innerHTML = verdictHtml(fresh, { error: "You're offline. Connect to get a verdict." }); return wire(); }
    box.innerHTML = verdictHtml(fresh, { busy: true });
    try {
      const v = await api("/api/verdict", { board: fresh.board, chats: plainChats(fresh), rounds: fresh.rounds ?? [], answers: fresh.chairAnswers ?? [] });
      const latest = store.get(entry.id) ?? fresh;
      latest.verdict = { ...v, at: Date.now(), turns: progress(latest) };
      store.put(latest);
      box.innerHTML = verdictHtml(latest);
      $("#verdictTitle").focus({ preventScroll: true });
    } catch (err) {
      box.innerHTML = verdictHtml(store.get(entry.id) ?? fresh, { error: err.message });
    }
    wire();
  };
  const wire = () => {
    const b = $("#verdictGo"); if (b) b.onclick = go;
    const f = $("#answerForm");
    if (f) f.onsubmit = (e) => {
      e.preventDefault();
      const answer = $("#chairAnswer").value.trim();
      if (!answer) return $("#chairAnswer").focus();
      const fresh = store.get(entry.id) ?? entry;
      (fresh.chairAnswers ??= []).push({ question: fresh.verdict.open_question, answer, at: Date.now() });
      fresh.chairAnswers = fresh.chairAnswers.slice(-5);
      store.put(fresh);
      go();
    };
  };
  wire();
}

// ------------------------------------------------------------ put it to the board
function roundHtml(entry, r) {
  return `<div class="round">
    <p class="round-q"><strong>You asked the board:</strong> ${esc(r.question)}</p>
    ${r.replies.map((p) => {
      const a = entry.board.advisors.find((x) => x.id === p.advisor_id);
      if (!a) return "";
      return `<div class="round-reply" style="--c:${esc(a.color)}">${face(a, "sm")}<div class="rr-body"><strong>${esc(firstName(a.name))}</strong> <span class="small muted">${esc(shortTitle(a))}</span>${md(p.reply)}</div></div>`;
    }).join("")}
  </div>`;
}

function roundtableHtml(entry, { busy = "", error = "" } = {}) {
  const rounds = entry.rounds ?? [];
  return `<h2 id="rtTitle" style="margin:0">Ask the whole board</h2>
    <p class="small muted" style="margin:0">One question, and every advisor answers in turn. They'll push back on each other, too.</p>
    ${rounds.map((r) => roundHtml(entry, r)).join("")}
    ${rounds.length ? `<p class="provenance-note">Board discussion answers come from each advisor's experience. Nothing is looked up here, so for cited sources ask an advisor one-on-one.</p>` : ""}
    ${busy ? `<div class="round"><p class="round-q"><strong>You asked the board:</strong> ${esc(busy)}</p><p class="verdict-busy" role="status">The board is talking it over…</p></div>` : ""}
    ${error ? `<p class="error">${esc(error)}</p>` : ""}
    <form class="answer-form" id="rtForm">
      <label class="small muted" for="rtText">Your question for everyone</label>
      <textarea id="rtText" rows="2" maxlength="1000" placeholder="e.g. Should we lease or build the first site?" ${busy ? "disabled" : ""}></textarea>
      <button class="btn" ${busy ? "disabled" : ""}>Put it to the board</button>
    </form>`;
}

function wireRoundtable(entry) {
  const box = $("#roundtable");
  const wire = () => {
    $("#rtForm").onsubmit = async (e) => {
      e.preventDefault();
      const question = $("#rtText").value.trim();
      if (question.length < 3) return $("#rtText").focus();
      const fresh = store.get(entry.id) ?? entry;
      if (!navigator.onLine) { box.innerHTML = roundtableHtml(fresh, { error: "You're offline. Connect to ask the board." }); return wire(); }
      box.innerHTML = roundtableHtml(fresh, { busy: question });
      try {
        const { replies } = await api("/api/roundtable", { board: fresh.board, question, rounds: fresh.rounds ?? [] });
        const latest = store.get(entry.id) ?? fresh;
        latest.rounds = [...(latest.rounds ?? []), { question, replies, at: Date.now() }].slice(-6);
        store.put(latest);
        box.innerHTML = roundtableHtml(latest);
        box.querySelectorAll(".round").item(latest.rounds.length - 1)?.scrollIntoView({ behavior: "smooth", block: "start" });
        const v = $("#verdict"); if (v && latest.verdict) v.innerHTML = verdictHtml(latest), wireVerdict(latest);
      } catch (err) {
        box.innerHTML = roundtableHtml(store.get(entry.id) ?? fresh, { error: err.message });
        $("#rtText").value = question;
      }
      wire();
    };
  };
  wire();
}

// ------------------------------------------------------------ meet the cast
let castCache = null;
const PICKS_KEY = "ab.picks";
const picks = {
  get() { try { return JSON.parse(sessionStorage.getItem(PICKS_KEY)) ?? []; } catch { return []; } },
  set(list) { try { sessionStorage.setItem(PICKS_KEY, JSON.stringify(list.slice(0, 4))); } catch {} },
};
const AREAS = [["all", "Everyone"], ["veterans", "Veterans"], ["operations", "Operations"], ["strategy", "Strategy"], ["finance", "Finance"], ["facilities", "Facilities"], ["regulatory", "Legal & regulatory"], ["clinical", "Clinical"], ["workforce", "Workforce"], ["payers", "Payers & market"], ["technology", "Technology"], ["military", "Military & VA"], ["community", "Community"]];
const CAST_COLORS = { champion: "#0d9488", skeptic: "#2563eb", pragmatist: "#7c3aed", "devil's advocate": "#c2410c" };

async function loadCast() {
  if (castCache) return castCache;
  const res = await fetch("/api/cast");
  if (!res.ok) throw new Error("Couldn't load the cast. Check your connection and try again.");
  return (castCache = await res.json());
}

async function viewCast() {
  setChrome({ title: "Meet the cast", back: "#/" });
  app.innerHTML = `<div class="building"><p>Gathering the cast…</p></div>`;
  let data;
  try { data = await loadCast(); }
  catch (err) { app.innerHTML = `<div class="card stack"><h2>Can't load the cast</h2><p class="muted">${esc(err.message)}</p><a class="btn" href="#/">Back</a></div>`; return; }
  if (!location.hash.startsWith("#/cast")) return;
  let area = "all";
  const vets = data.cast.filter((c) => c.military).length;
  const person = (c) => ({ ...c, color: CAST_COLORS[c.stance] ?? "#2563eb" });
  const render = () => {
    const chosen = picks.get();
    const shown = data.cast.filter((c) => area === "all" || (area === "veterans" ? c.military : c.area === area));
    app.innerHTML = `
      <section class="stack">
        <h1 class="board-title">Meet the cast</h1>
        <p class="muted" style="margin:0">${data.cast.length} advisors, ${vets} of them veterans, led by ${esc(data.chair.title)}. Each board seats the 3–4 your idea needs, or pick your own.</p>
        <article class="card cast-chair">${CHAIR_FACE}<div><h3>${esc(data.chair.title)}</h3><p class="small muted" style="margin:0">${esc(data.chair.background)}</p><p class="small" style="margin:6px 0 0"><em>"${esc(data.chair.signature_question)}"</em></p></div></article>
        <div class="chips cast-filter" role="group" aria-label="Filter the cast">${AREAS.map(([k, label]) => `<button type="button" class="chip" data-area="${k}" aria-pressed="${k === area}">${esc(label)}</button>`).join("")}</div>
        <div class="advisors cast-grid">${shown.map((c) => {
          const on = chosen.includes(c.id);
          return `<article class="card advisor cast-card ${on ? "picked" : ""}" style="--c:${CAST_COLORS[c.stance]}">
            <header>${face(person(c))}<div><h3>${esc(c.name)}</h3><div class="role">${esc(c.role)}</div>${c.military ? `<div class="vet">★ ${esc(c.military)}</div>` : ""}</div></header>
            <div class="row" style="justify-content:flex-start"><span class="tag">${esc(c.stance)}</span></div>
            <p class="small" style="margin:0">${esc(c.background)}</p>
            <h4 class="card-label">Always asks</h4><blockquote><p>"${esc(c.signature_question)}"</p></blockquote>
            <p class="small muted" style="margin:0"><strong>Blind spot:</strong> ${esc(c.blind_spot)}</p>
            <button type="button" class="btn ${on ? "" : "ghost"}" data-pick="${esc(c.id)}" aria-pressed="${on}">${on ? "✓ On your board" : `Pick ${esc(firstName(c.name))}`}</button>
          </article>`;
        }).join("")}</div>
        ${FOOTER}
      </section>
      <div class="pick-bar" ${chosen.length ? "" : "hidden"}>
        <span>${chosen.length} picked${chosen.length < 2 ? " · pick at least 2" : ""}</span>
        <button type="button" class="btn ghost" id="pickClear">Clear</button>
        <button type="button" class="btn" id="pickGo" ${chosen.length < 2 ? "disabled" : ""}>Use this board</button>
      </div>`;
    app.querySelectorAll("[data-area]").forEach((b) => (b.onclick = () => { area = b.dataset.area; render(); }));
    app.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => {
      const id = b.dataset.pick;
      let list = picks.get();
      if (list.includes(id)) list = list.filter((x) => x !== id);
      else if (list.length >= 4) return toast("A board has room for 4. Remove someone first.");
      else list.push(id);
      picks.set(list);
      const y = window.scrollY; render(); window.scrollTo(0, y);
      app.querySelector(`[data-pick="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    }));
    $("#pickClear") && ($("#pickClear").onclick = () => { picks.set([]); render(); });
    $("#pickGo") && ($("#pickGo").onclick = () => { location.hash = "#/"; });
  };
  render();
}

let activeRequest = null;

function viewChat(entry, advisor) {
  setChrome({ title: advisor.name, back: `#/b/${entry.id}`, chat: true });
  const history = (entry.chats[advisor.id] ??= []);
  const avatar = face;

  app.innerHTML = `
    <nav class="switcher" aria-label="Advisors">${entry.board.advisors.map((a) => {
      const n = (entry.chats[a.id] ?? []).filter((m) => m.role === "user").length;
      return `<a href="#/b/${entry.id}/${a.id}" style="--c:${esc(a.color)}" ${a.id === advisor.id ? 'aria-current="page"' : ""}>${avatar(a, "sm")}<span>${esc(firstName(a.name))}</span>${n ? `<span class="count">${n}</span>` : ""}</a>`;
    }).join("")}</nav>
    <div class="thread" id="thread" aria-live="polite">
      <div class="intro">${avatar(advisor)}<div><strong>${esc(advisor.name)}</strong> <span class="tag">${esc(advisor.stance)}</span><div class="small muted">${esc(advisor.role)}</div>${advisor.military ? `<div class="vet">★ ${esc(advisor.military)}</div>` : ""}</div></div>
      <div class="msg assistant"><div class="body">${md(advisor.opening_take)}<p class="provenance-note">First take, from ${esc(firstName(advisor.name))}'s experience. Ask a question and ${esc(firstName(advisor.name))} will check official sources where it matters.</p></div></div>
    </div>
    <div class="suggestions" id="suggestions"></div>
    <form class="chat-input" id="chatForm">
      <textarea id="chatText" rows="1" placeholder="Ask ${esc(firstName(advisor.name))} anything…" aria-label="Message"></textarea>
      <button class="btn send" id="sendBtn" aria-label="Send">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor"/></svg>
      </button>
    </form>`;

  const thread = $("#thread");
  const ta = $("#chatText");
  const sendBtn = $("#sendBtn");

  const renderSources = (items) => provenance(items, advisor);

  const addMsg = (m) => {
    const el = document.createElement("div");
    el.className = `msg ${m.role}`;
    if (m.role === "user") el.textContent = m.content;
    else el.innerHTML = `${avatar(advisor, "sm")}<div class="body">${md(m.content)}${renderSources(m.sources)}</div>`;
    thread.append(el);
    return el;
  };
  history.forEach(addMsg);

  const showSuggestions = () => {
    const box = $("#suggestions");
    box.innerHTML = history.length ? "" : advisor.suggested_questions.map((q) => `<button class="chip" type="button">${esc(q)}</button>`).join("");
    box.onclick = (e) => { const c = e.target.closest(".chip"); if (c) { ta.value = c.textContent; send(); } };
  };
  showSuggestions();

  const autosize = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, window.innerHeight * 0.4) + "px"; };
  ta.addEventListener("input", autosize);
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(hover: hover)").matches) { e.preventDefault(); send(); }
  });
  $("#chatForm").onsubmit = (e) => { e.preventDefault(); send(); };
  requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight }));

  async function send() {
    const text = ta.value.trim();
    if (!text || activeRequest) return;
    if (!navigator.onLine) { alert("You're offline. Connect to keep chatting."); return; }
    ta.value = ""; autosize();
    $("#suggestions").innerHTML = "";
    const userMsg = { role: "user", content: text };
    history.push(userMsg);
    addMsg(userMsg);
    persist();

    const el = document.createElement("div");
    el.className = "msg assistant";
    el.innerHTML = `${avatar(advisor, "sm")}<div class="body"><div class="status"><span class="pulse"><i></i><i></i><i></i></span><span class="label">Thinking…</span></div><div class="text"></div></div>`;
    thread.append(el);
    el.scrollIntoView({ block: "end", behavior: "smooth" });
    const body = $(".body", el), textEl = $(".text", el), statusEl = $(".status", el);
    let answer = "", sources = [];
    const ctrl = new AbortController();
    activeRequest = ctrl;
    sendBtn.disabled = true;

    try {
      const res = await api("/api/chat", {
        board: entry.board,
        advisorId: advisor.id,
        messages: history.map(({ role, content }) => ({ role, content })),
        rounds: (store.get(entry.id) ?? entry).rounds ?? [],
      }, { stream: true, signal: ctrl.signal });
      for await (const ev of ndjson(res)) {
        if (ev.type === "text") { answer += ev.text; textEl.innerHTML = md(answer); statusEl.hidden = true; }
        else if (ev.type === "break") { answer = answer.trimEnd() + "\n\n"; }
        else if (ev.type === "status") { statusEl.hidden = false; $(".label", statusEl).textContent = ev.label; }
        else if (ev.type === "sources") sources = ev.items;
        else if (ev.type === "error") throw new Error(ev.error);
        const nearBottom = window.innerHeight + window.scrollY > document.body.scrollHeight - 160;
        if (nearBottom) window.scrollTo({ top: document.body.scrollHeight });
      }
      if (!answer.trim()) throw new Error("No answer came back. Please try again.");
      const m = { role: "assistant", content: answer.trim(), sources };
      history.push(m);
      body.innerHTML = md(m.content) + renderSources(sources);
      persist();
    } catch (err) {
      // Drop the unanswered question so the history keeps alternating, and give it back for a retry.
      history.pop();
      persist();
      el.remove();
      thread.lastElementChild?.remove();
      ta.value = text; autosize();
      if (err.name !== "AbortError") {
        const e = document.createElement("p");
        e.className = "error";
        e.textContent = err.message;
        thread.append(e);
        setTimeout(() => e.remove(), 8000);
      }
      showSuggestions();
    } finally {
      activeRequest = null;
      sendBtn.disabled = false;
    }
  }

  function persist() {
    const fresh = store.get(entry.id) ?? entry;
    fresh.chats[advisor.id] = history;
    store.put(fresh);
  }
}

function viewMissing() {
  setChrome({ back: "#/" });
  app.innerHTML = `<div class="card stack"><h2>Board not found</h2><p class="muted">Boards are saved on the device where you made them.</p><a class="btn" href="#/">Start a new board</a></div>`;
}

// ------------------------------------------------------------ sharing
function toast(text) {
  const t = document.createElement("div");
  t.className = "toast"; t.setAttribute("role", "status"); t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 3200);
}

function wireShare(entry) {
  const dlg = $("#shareDlg"), go = $("#shareGo"), chats = $("#shareChats"), note = $("#shareNote"), field = $("#shareField");
  const hasChats = Object.values(entry.chats ?? {}).some((c) => c.length);
  $("#shareChatsRow").hidden = !hasChats;
  let link = null;
  // Build the link before the tap: iOS only allows share/copy straight from a tap, not after an await.
  async function prepare() {
    link = null; go.disabled = true; go.textContent = "Preparing…"; field.hidden = true;
    const r = await shareUrl(entry, { withChats: hasChats && chats.checked });
    link = r.url;
    note.hidden = !r.droppedChats;
    note.textContent = r.droppedChats ? "The chats are too long to fit in a link, so this link shares the board only." : "";
    go.disabled = false;
    go.textContent = navigator.share ? "Share link…" : "Copy link";
  }
  chats.onchange = prepare;
  $("#shareBoard").onclick = () => { dlg.showModal(); prepare(); };
  go.onclick = async () => {
    if (!link) return;
    try {
      if (navigator.share) { await navigator.share({ title: `Advisory Board: ${entry.board.title}`, url: link }); return; }
      await navigator.clipboard.writeText(link);
      dlg.close(); toast("Link copied. Paste it anywhere to open this board.");
    } catch (e) {
      if (e?.name === "AbortError") return; // user closed the share sheet
      field.hidden = false; field.value = link; field.focus(); field.select();
      note.hidden = false; note.textContent = "Copy this link:";
    }
  };
}

/** #/s/<payload>: save a shared board to this device, then open it. */
async function viewImport(payload) {
  setChrome({ back: "#/" });
  app.innerHTML = `<div class="card stack"><h2>Opening shared board…</h2></div>`;
  let shared;
  try { shared = await readShare(payload); }
  catch (e) {
    app.innerHTML = `<div class="card stack"><h2>Can't open this link</h2><p class="muted">${esc(e.message)} Ask for the link again, and make sure it was copied in full.</p><a class="btn" href="#/">Go to my boards</a></div>`;
    return;
  }
  const mine = shared.id && store.get(shared.id);
  let entry;
  if (mine) {
    // Same board already here: keep it, but take any advisor's chat that's longer in the link.
    for (const [aid, msgs] of Object.entries(shared.chats)) if (msgs.length > (mine.chats[aid]?.length ?? 0)) mine.chats[aid] = msgs;
    if (shared.verdict && (!mine.verdict || shared.verdict.at > mine.verdict.at)) mine.verdict = shared.verdict;
    if ((shared.rounds?.length ?? 0) > (mine.rounds?.length ?? 0)) mine.rounds = shared.rounds;
    if ((shared.chairAnswers?.length ?? 0) > (mine.chairAnswers?.length ?? 0)) mine.chairAnswers = shared.chairAnswers;
    entry = mine;
  } else {
    entry = { ...shared, id: shared.id ?? uid() };
  }
  store.put(entry);
  history.replaceState(null, "", `#/b/${entry.id}`); // drop the long link from history
  route();
  toast(mine ? "Board updated on this device." : "Board saved to this device.");
}

// ------------------------------------------------------------ router
function route() {
  if (activeRequest) { activeRequest.abort(); activeRequest = null; }
  const [, kind, id, advisorId] = location.hash.replace(/^#\/?/, "#/").split("/");
  if (kind === "s" && id) return void viewImport(id);
  if (kind === "cast") { window.scrollTo(0, 0); return void viewCast(); }
  if (kind === "b" && id) {
    const entry = store.get(id);
    if (!entry) return viewMissing();
    const adv = advisorId && entry.board.advisors.find((a) => a.id === advisorId);
    if (advisorId && !adv) return viewMissing();
    adv ? viewChat(entry, adv) : viewBoard(entry);
  } else viewHome();
  if (!(kind === "b" && advisorId)) window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
}
window.addEventListener("hashchange", route);
route();

// ------------------------------------------------------------ settings, offline, install
const dlg = $("#settings");
function openSettings() {
  $("#accessCode").value = store.code();
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  $("#installHint").textContent = standalone
    ? "Installed as an app."
    : ios
      ? "To install: tap Share, then “Add to Home Screen”."
      : "To install: use your browser's “Install app” or “Add to Home screen” option.";
  dlg.showModal();
}
$("#settingsBtn").onclick = openSettings;
$("#saveSettings").onclick = () => store.setCode($("#accessCode").value.trim());
$("#clearData").onclick = () => {
  if (!confirm("Delete every board and chat saved on this device?")) return;
  store.save([]);
  dlg.close();
  location.hash = "#/";
  route();
};

const syncOnline = () => ($("#offlineBanner").hidden = navigator.onLine);
addEventListener("online", syncOnline);
addEventListener("offline", syncOnline);
syncOnline();

if ("serviceWorker" in navigator) {
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch((e) => console.warn("SW", e)));
}
