# Advisory Board

A mobile-first progressive web app (PWA) for stress-testing healthcare business ideas. Type in a scenario or challenge, and the app seats a custom board of 3–4 healthcare advisors with different lenses: a skeptical CFO, a regulatory attorney, a clinical operations leader, a patient advocate, and so on. You then chat with each advisor one by one. When an advisor's answer depends on regulation, reimbursement, FDA status, clinical evidence or market size, the advisor looks it up in **free official sources** and shows you the links.

You can install it to the home screen on a phone, tablet or computer. Saved boards and chats stay readable offline.

**Share a board to another device:** on a board, tap **Share board**. The board (and your chats, if they fit) is compressed into the link itself, after the `#`, which browsers never send to a server. Nothing is uploaded or stored online. Opening the link saves a copy on that device. Anyone with the link can read what's in it, so don't share anything confidential.

> The advisors are AI personas, not real people. Use them to brainstorm, not for legal, medical, financial or regulatory advice. Don't enter patient-identifiable information (PHI).

## How it works

```
phone / tablet / desktop (PWA, offline shell, boards saved on the device)
        │  POST /api/board  { scenario }            → board JSON (3–4 advisors)
        │  POST /api/chat   { board, advisor, msgs } → streamed answer + sources
        │  POST /api/verdict { board, chats, rounds, answers } → the Chair's verdict JSON
        │  POST /api/roundtable { board, question }   → every advisor answers one question
        │  GET  /api/cast                             → the cast, for the "Meet the cast" page
        ▼
Netlify Functions (netlify/functions/*.mts)
        │  Claude API (Anthropic SDK): structured output for the board,
        │  streaming plus tool use for each advisor's answers
        ▼
Evidence tools (netlify/lib/evidence.mts): free, official, no API key needed
```

| Path | What it is |
|---|---|
| `public/` | The PWA: `index.html`, `app.js` (no build step), `boardroom.js` (the illustrated room), `share.js` (share links), `styles.css`, `sw.js`, `manifest.webmanifest`, `icons/` |
| `netlify/lib/cast.mts` | The standing cast: 30 fictional advisors (18 of them veterans) plus the Board Chair, Colonel (Ret.) Evelyn Grant. Each has a fixed title, stance, voice, signature question, blind spot and look. |
| `netlify/functions/board.mts` | Builds the board by seating 3–4 advisors from the cast. Structured output with a dedicated veteran seat guarantees every board includes a veteran. |
| `netlify/functions/roundtable.mts` | "Ask the whole board": one question, a short in-character answer from every advisor, who may react to each other. |
| `netlify/functions/roster.mts` | Serves the public cast list at `/api/cast` (no AI call, no access code). |
| `netlify/functions/verdict.mts` | The Chair's verdict: go, test first or no-go, with agreements, disagreements and three next steps, based on the first takes and the user's chats. |
| `netlify/functions/chat.mts` | One advisor's reply, streamed as NDJSON. Runs up to 3 rounds of lookups, then answers within Netlify's 60-second streaming limit. |
| `netlify/lib/evidence.mts` | The data-source tools and the list of allowed official domains. |
| `scripts/` | `make-icons.py` (PNG icons), `mock-server.mjs` + `smoke-ui.cjs` (phone UI smoke test, no API key needed), `test-evidence.mts` (evidence fixture test) |
| `.claude/agents/`, `.claude/skills/`, `CLAUDE.md` | The Claude Code expert team that maintains this app. See [docs/expert-roster.md](docs/expert-roster.md). |

## Official data sources

These were picked for being **free, official, keyless, and useful for business stress-testing**. Each was checked against the live API before building.

| Tool | Source | What advisors use it for |
|---|---|---|
| `search_federal_register` | [Federal Register API](https://www.federalregister.gov/developers/documentation/api/v1) | CMS payment rules, HHS/OCR HIPAA rules, FDA and DEA notices: what changed and what's proposed |
| `search_cfr` | [eCFR API](https://www.ecfr.gov/developers/documentation/api/v1) | The current regulation text: 42 CFR (Medicare/Medicaid), 45 CFR (HIPAA), 21 CFR (FDA) |
| `search_pubmed` | [NCBI E-utilities](https://www.ncbi.nlm.nih.gov/books/NBK25501/) | Peer-reviewed evidence on outcomes, cost-effectiveness and adoption |
| `search_clinical_trials` | [ClinicalTrials.gov API v2](https://clinicaltrials.gov/data-api/api) | How mature the evidence is, plus competitor trials and sponsors |
| `search_openfda` | [openFDA](https://open.fda.gov/apis/) | 510(k) clearances (regulatory precedent, competitors), recalls, drug labels, device adverse events |
| `count_providers` | [CMS NPPES NPI Registry API](https://npiregistry.cms.hhs.gov/api-page) | Rough market sizing, plus partner and competitor discovery by specialty and location |
| `web_search` (Anthropic server tool) | Restricted to official domains: cms.gov, hhs.gov, cdc.gov, fda.gov, nih.gov, medpac.gov and others | CMS fact sheets, MLN booklets, OIG reports, CDC statistics: things without a clean API |

**Considered but not wired in (yet):**
- **Regulations.gov** needs a free api.data.gov key. Add it for public comments on proposed rules.
- **data.cms.gov** dataset IDs change often. Good candidates: Medicare Provider Utilization and Payment Data, Hospital Price Transparency.
- **CDC WONDER / data.cdc.gov (Socrata)** has good population-health data, but queries are dataset-specific.
- **Census ACS API** gives demographics for market sizing. Its free key is optional at low volume.
- **AHRQ HCUP** and **KFF** are useful, but have no general-purpose free API.

## Deploy to Netlify

1. In Netlify, choose **Add new project → Import an existing project → GitHub**, then pick this repo. The build settings come from `netlify.toml`: publish `public/`, functions in `netlify/functions/`.
2. Under **Project configuration → Environment variables**, add these, scoped to **Functions**:
   - `ANTHROPIC_API_KEY` (required): from console.anthropic.com.
   - `APP_ACCESS_CODE` (recommended): any passphrase. When set, the app asks for it once (Settings ⚙), so a public URL can't spend your API credits.
   - `ADVISOR_MODEL` (optional): defaults to `claude-opus-5-5`. Set `claude-sonnet-5-5` for lower cost and faster replies.
3. Deploy. Open the site on your phone, then use **Share → Add to Home Screen** (iOS) or **Install app** (Android/Chrome).

Both functions are rate-limited per IP: 10 boards and 30 chat messages per minute.

## Local development

```bash
npm install
```

```bash
npx netlify dev
```

Put `ANTHROPIC_API_KEY` in a local `.env` file. It's gitignored. Run `npm run typecheck` to check the functions.

## Ideas for next steps

- A "board synthesis" view that summarizes where advisors agree and disagree, and lists the top 3 open risks.
- Let one advisor respond to another's argument ("What would Maya say to that?").
- Export a board and its chats to PDF.
- Accounts and sync across devices (Netlify Identity + Blobs), so a board started on a phone continues on a laptop.
