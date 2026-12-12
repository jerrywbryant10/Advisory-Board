// Mock API + static server for UI checks without an Anthropic key: node scripts/mock-server.mjs  (port 8899)
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = new URL("../public", import.meta.url).pathname;
const board = { title: "RPM for Medicare Hypertension", scenario_summary: "A 12-clinic primary care group is weighing remote patient monitoring for hypertension and CHF patients on Medicare. The decision is whether reimbursement and staffing support a profitable program.", key_risks: ["Billing compliance", "Staffing load", "Patient adherence", "Device logistics"],
 advisors: [
  { id: "teresa-vaughn", cast_id: "teresa-vaughn", name: "Teresa Vaughn", short_title: "Revenue Cycle Director", hair: "ponytail", military: "Air Force, retired (medical administration)", role: "Revenue Cycle Director", organization_type: "Physician group", expertise: ["Coding and billing"], stance: "pragmatist", why_on_panel: "Tests whether RPM billing holds up month to month.", opening_take: "RPM codes look great on paper, but **16 days of readings** a month is where programs bleed. Who codes it, and how long until the cash lands?", suggested_questions: ["What adherence rate breaks even?", "Which CPT codes matter most?", "Should we outsource monitoring?"], evidence_focus: ["federal_register"], color: "#2563eb" },
  { id: "marcus-hale", cast_id: "marcus-hale", name: "Marcus Hale", short_title: "Former CFO", hair: "side_part", role: "Former CFO, regional health system", organization_type: "Health system", expertise: ["Capital planning"], stance: "skeptic", why_on_panel: "Checks the break-even math.", opening_take: "What's the break-even volume, and how long until we hit it?", suggested_questions: ["What's a realistic payback period?"], evidence_focus: ["cfr"], color: "#0d9488" },
  { id: "a3-priya-shah", name: "Dr. Priya Shah", role: "CMIO, multispecialty group", organization_type: "Medical group", expertise: ["Workflow"], stance: "champion", why_on_panel: "Workflow and alert fatigue.", opening_take: "Done well, this cuts CHF readmissions.", suggested_questions: ["How do we triage alerts?"], evidence_focus: ["pubmed"], color: "#c2410c" }]};
const verdict = { decision: "test first", headline: "Run a 90-day pilot in two clinics before committing all twelve.", reasoning: "**Marcus Hale** doubts the payback, and **Teresa Vaughn** says the 16-day rule decides revenue. A small pilot answers both.", agreements: ["Adherence drives the money"], disagreements: ["Marcus wants a vendor; Priya wants in-house nurses"], next_steps: ["You: pick two clinics with the most hypertension patients", "Revenue cycle lead: model 60% and 80% adherence", "Healthcare attorney: review consent and supervision"], open_question: "What adherence rate can your patients actually sustain?", advisors_talked_to: 1 };
const { publicCast } = await import("../netlify/lib/cast.mts");
http.createServer(async (req, res) => {
  if (req.url === "/api/cast") { res.setHeader("content-type","application/json"); return res.end(JSON.stringify(publicCast())); }
  if (req.url === "/api/roundtable") {
    await new Promise(r => setTimeout(r, 500)); res.setHeader("content-type","application/json");
    return res.end(JSON.stringify({ replies: [
      { advisor_id: "marcus-hale", reply: "Lease first. Tie up **less capital** until the volume shows up." },
      { advisor_id: "teresa-vaughn", reply: "I'm with Marcus, but make sure the billing setup is ready on day one." },
      { advisor_id: "a3-priya-shah", reply: "Either way, the workflow has to fit the clinic. Pilot it before you sign anything long." }] }));
  }
  if (req.url === "/api/board") { await new Promise(r => setTimeout(r, 600)); res.setHeader("content-type","application/json"); return res.end(JSON.stringify(board)); }
  if (req.url === "/api/verdict") { await new Promise(r => setTimeout(r, 500)); res.setHeader("content-type","application/json"); return res.end(JSON.stringify(verdict)); }
  if (req.url === "/api/chat") {
    res.setHeader("content-type", "application/x-ndjson");
    const send = (o) => res.write(JSON.stringify(o) + "\n");
    send({ type: "status", label: "Checking Federal Register…" }); await new Promise(r => setTimeout(r, 400));
    for (const t of ["Here's my read. ", "The 2026 fee schedule keeps **99454** at 16 days.\n\n", "- Budget for 60% adherence\n- Staff one RN per 400 patients\n\n", "What's your current care-management headcount?"]) { send({ type: "text", text: t }); await new Promise(r => setTimeout(r, 150)); }
    send({ type: "sources", items: [{ title: "Medicare Program; CY 2026 Payment Policies Under the Physician Fee Schedule", url: "https://www.federalregister.gov/", source: "Federal Register", detail: "Rule · 2025-11-05" }, { title: "42 CFR 410.78 — Telehealth services", url: "https://www.ecfr.gov/current/title-42/section-410.78", source: "eCFR" }] });
    send({ type: "done" }); return res.end();
  }
  let p = path.join(root, req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  if (!fs.existsSync(p)) p = path.join(root, "index.html");
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
  res.setHeader("content-type", types[path.extname(p)] ?? "application/octet-stream"); fs.createReadStream(p).pipe(res);
}).listen(8899, () => console.log("ready"));
