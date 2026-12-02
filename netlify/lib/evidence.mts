// Evidence tools: free, official, no-key-required healthcare data sources.
// Advisors call these to ground their answers; every result carries a link
// back to the primary source so the user can verify it.
import type Anthropic from "@anthropic-ai/sdk";

export interface Source {
  title: string;
  url: string;
  source: string; // e.g. "Federal Register"
  detail?: string; // date, status, agency...
}

export interface ToolOutcome {
  text: string; // compact text the model reads
  sources: Source[]; // links shown to the user
}

const UA = "AdvisoryBoardPWA/0.1 (evidence lookup)";
const TIMEOUT_MS = 8000;

async function getJSON(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": UA },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${new URL(url).hostname} returned HTTP ${res.status}`);
  return res.json();
}

const clip = (s: unknown, n = 400) => {
  const t = String(s ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};

// ---------------------------------------------------------------- tools

async function federalRegister(query: string): Promise<ToolOutcome> {
  const p = new URLSearchParams({ "conditions[term]": query, per_page: "6", order: "relevance" });
  for (const f of ["title", "publication_date", "html_url", "abstract", "agencies", "type"]) p.append("fields[]", f);
  const data = await getJSON(`https://www.federalregister.gov/api/v1/documents.json?${p}`);
  const docs: any[] = data.results ?? [];
  const sources = docs.map((d) => ({
    title: d.title,
    url: d.html_url,
    source: "Federal Register",
    detail: `${d.type} · ${d.publication_date}`,
  }));
  const text = docs.length
    ? docs
        .map(
          (d, i) =>
            `[${i + 1}] ${d.title} (${d.type}, ${d.publication_date}; ${(d.agencies ?? []).map((a: any) => a.name).join(", ")})\n${clip(d.abstract, 500)}\n${d.html_url}`,
        )
        .join("\n\n")
    : "No Federal Register documents matched.";
  return { text: `Federal Register: ${data.count ?? 0} matching documents. Top results:\n\n${text}`, sources };
}

async function ecfr(query: string): Promise<ToolOutcome> {
  const p = new URLSearchParams({ query, per_page: "20" });
  const data = await getJSON(`https://www.ecfr.gov/api/search/v1/results?${p}`);
  // Results include historical versions; keep the newest version of each section.
  const seen = new Map<string, any>();
  for (const r of data.results ?? []) {
    const h = r.hierarchy ?? {};
    const key = `${h.title}-${h.section ?? h.part}`;
    const prev = seen.get(key);
    if (!prev || (r.ends_on === null && prev.ends_on !== null) || String(r.starts_on) > String(prev.starts_on)) {
      seen.set(key, r);
    }
  }
  const rows = [...seen.values()].slice(0, 6);
  const sources = rows.map((r) => {
    const h = r.hierarchy ?? {};
    const url = h.section
      ? `https://www.ecfr.gov/current/title-${h.title}/section-${h.section}`
      : `https://www.ecfr.gov/current/title-${h.title}/part-${h.part}`;
    return {
      title: `${h.title} CFR ${h.section ?? `Part ${h.part}`} — ${clip(r.headings?.section ?? r.headings?.part, 90)}`,
      url,
      source: "eCFR",
      detail: clip(r.headings?.chapter, 80),
    };
  });
  const text = rows.length
    ? rows.map((r, i) => `[${i + 1}] ${sources[i].title}\nExcerpt: ${clip(r.full_text_excerpt, 450)}\n${sources[i].url}`).join("\n\n")
    : "No regulation sections matched.";
  return { text: `Code of Federal Regulations (current text):\n\n${text}`, sources };
}

async function pubmed(query: string): Promise<ToolOutcome> {
  const s = new URLSearchParams({ db: "pubmed", term: query, retmode: "json", retmax: "6", sort: "relevance" });
  const ids: string[] = (await getJSON(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${s}`)).esearchresult?.idlist ?? [];
  if (!ids.length) return { text: "No PubMed articles matched.", sources: [] };
  const sum = await getJSON(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`,
  );
  const items = ids.map((id) => sum.result?.[id]).filter(Boolean);
  const sources = items.map((a: any) => ({
    title: clip(a.title, 160),
    url: `https://pubmed.ncbi.nlm.nih.gov/${a.uid}/`,
    source: "PubMed",
    detail: `${a.source} · ${a.pubdate}`,
  }));
  const text = items
    .map((a: any, i: number) => `[${i + 1}] ${a.title} — ${a.fulljournalname} (${a.pubdate}); ${(a.pubtype ?? []).join(", ")}\n${sources[i].url}`)
    .join("\n\n");
  return { text: `PubMed (titles and journals only; abstracts not retrieved):\n\n${text}`, sources };
}

async function clinicalTrials(query: string): Promise<ToolOutcome> {
  const p = new URLSearchParams({
    "query.term": query,
    pageSize: "6",
    countTotal: "true",
    fields: "NCTId,BriefTitle,OverallStatus,Phase,LeadSponsorName,StartDate,EnrollmentCount",
  });
  const data = await getJSON(`https://clinicaltrials.gov/api/v2/studies?${p}`);
  const studies: any[] = (data.studies ?? []).map((s: any) => s.protocolSection ?? {});
  const sources = studies.map((s) => {
    const id = s.identificationModule?.nctId;
    return {
      title: clip(s.identificationModule?.briefTitle, 160),
      url: `https://clinicaltrials.gov/study/${id}`,
      source: "ClinicalTrials.gov",
      detail: `${id} · ${s.statusModule?.overallStatus ?? "?"}`,
    };
  });
  const text = studies
    .map(
      (s, i) =>
        `[${i + 1}] ${s.identificationModule?.briefTitle} — ${s.statusModule?.overallStatus}, phase ${(s.designModule?.phases ?? ["n/a"]).join("/")}, sponsor ${s.sponsorCollaboratorsModule?.leadSponsor?.name ?? "?"}, start ${s.statusModule?.startDateStruct?.date ?? "?"}, enrollment ${s.designModule?.enrollmentInfo?.count ?? "?"}\n${sources[i].url}`,
    )
    .join("\n\n");
  return {
    text: `ClinicalTrials.gov: ${data.totalCount ?? studies.length} matching studies. Top results:\n\n${text || "none"}`,
    sources,
  };
}

const FDA_DATASETS: Record<string, { path: string; field: string; label: string }> = {
  device_510k: { path: "device/510k", field: "device_name", label: "FDA 510(k) clearances" },
  device_recall: { path: "device/enforcement", field: "product_description", label: "FDA device recalls" },
  drug_label: { path: "drug/label", field: "openfda.generic_name", label: "FDA drug labels" },
  drug_recall: { path: "drug/enforcement", field: "product_description", label: "FDA drug recalls" },
  adverse_events_device: { path: "device/event", field: "device.generic_name", label: "FDA device adverse events (MAUDE)" },
};

async function openFDA(dataset: string, query: string): Promise<ToolOutcome> {
  const ds = FDA_DATASETS[dataset];
  if (!ds) throw new Error(`unknown dataset ${dataset}`);
  const q = query.replace(/"/g, "");
  const url = `https://api.fda.gov/${ds.path}.json?search=${encodeURIComponent(`${ds.field}:"${q}"`)}&limit=5`;
  let data: any;
  try {
    data = await getJSON(url);
  } catch (e) {
    if (String(e).includes("404")) return { text: `${ds.label}: no matches for "${q}".`, sources: [] };
    throw e;
  }
  const rows: any[] = data.results ?? [];
  const total = data.meta?.results?.total ?? rows.length;
  const fmt = (r: any): { line: string; src: Source } => {
    switch (dataset) {
      case "device_510k":
        return {
          line: `${r.k_number}: ${r.device_name} — ${r.applicant}, ${r.decision_description} ${r.decision_date}, class ${r.openfda?.device_class ?? "?"}`,
          src: {
            title: `${r.k_number} · ${clip(r.device_name, 100)}`,
            url: `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=${r.k_number}`,
            source: "openFDA 510(k)",
            detail: `${r.applicant} · ${r.decision_date}`,
          },
        };
      case "drug_label":
        return {
          line: `${(r.openfda?.brand_name ?? ["?"])[0]} (${(r.openfda?.generic_name ?? ["?"])[0]}) — ${(r.openfda?.manufacturer_name ?? ["?"])[0]}. Indications: ${clip(r.indications_and_usage?.[0], 300)}`,
          src: {
            title: `${(r.openfda?.brand_name ?? ["Drug label"])[0]} label`,
            url: r.set_id ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${r.set_id}` : "https://open.fda.gov/apis/drug/label/",
            source: "openFDA / DailyMed",
            detail: (r.openfda?.manufacturer_name ?? [""])[0],
          },
        };
      case "adverse_events_device":
        return {
          line: `${r.date_received}: ${(r.device ?? [])[0]?.brand_name ?? "?"} — ${r.event_type}. ${clip(r.mdr_text?.[0]?.text, 200)}`,
          src: {
            title: `MAUDE report ${r.report_number ?? ""}`.trim(),
            url: "https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfmaude/search.cfm",
            source: "openFDA MAUDE",
            detail: r.date_received,
          },
        };
      default:
        return {
          line: `${r.recall_number}: ${clip(r.product_description, 160)} — ${r.classification}, ${r.status}, reason: ${clip(r.reason_for_recall, 200)} (${r.recall_initiation_date})`,
          src: {
            title: `${r.recall_number} · ${clip(r.product_description, 90)}`,
            url: "https://www.accessdata.fda.gov/scripts/ires/index.cfm",
            source: "openFDA recalls",
            detail: `${r.classification} · ${r.recall_initiation_date}`,
          },
        };
    }
  };
  const out = rows.map(fmt);
  return {
    text: `${ds.label}: ${total} total matches. Sample:\n${out.map((o, i) => `[${i + 1}] ${o.line}`).join("\n") || "none"}\nNote: openFDA data is unvalidated; verify before relying on it.`,
    sources: out.map((o) => o.src),
  };
}

async function npiProviders(args: { taxonomy: string; city?: string; state?: string; organization?: boolean }): Promise<ToolOutcome> {
  const p = new URLSearchParams({ version: "2.1", taxonomy_description: args.taxonomy, limit: "200" });
  if (args.city) p.set("city", args.city);
  if (args.state) p.set("state", args.state);
  if (args.organization !== undefined) p.set("enumeration_type", args.organization ? "NPI-2" : "NPI-1");
  const data = await getJSON(`https://npiregistry.cms.hhs.gov/api/?${p}`);
  const rows: any[] = data.results ?? [];
  const count = data.result_count ?? rows.length;
  const where = [args.city, args.state].filter(Boolean).join(", ") || "US";
  const sample = rows.slice(0, 5).map((r) => {
    const b = r.basic ?? {};
    const name = b.organization_name ?? `${b.first_name ?? ""} ${b.last_name ?? ""} ${b.credential ?? ""}`.trim();
    const loc = (r.addresses ?? []).find((a: any) => a.address_purpose === "LOCATION") ?? {};
    return `${name} — ${(r.taxonomies ?? []).find((t: any) => t.primary)?.desc ?? ""}, ${loc.city ?? ""} ${loc.state ?? ""} (NPI ${r.number})`;
  });
  const capped = count >= 200 ? " (the registry caps a query at 200, so the true number is at least this)" : "";
  return {
    text: `NPPES NPI Registry: ${count} ${args.organization ? "organizations" : "providers"} matching "${args.taxonomy}" in ${where}${capped}.\nSample:\n${sample.join("\n") || "none"}`,
    sources: [
      {
        title: `NPI Registry: "${args.taxonomy}" in ${where}`,
        url: `https://npiregistry.cms.hhs.gov/search`,
        source: "CMS NPPES",
        detail: `${count}${count >= 200 ? "+" : ""} results`,
      },
    ],
  };
}

// ---------------------------------------------------------------- schema

const q = (description: string) => ({ type: "string" as const, description });

export const EVIDENCE_TOOLS: Anthropic.Beta.BetaToolUnion[] = [
  {
    name: "search_federal_register",
    description:
      "Search the Federal Register for federal rules, proposed rules, and notices (CMS payment rules, HHS/OCR HIPAA rules, FDA guidance notices, DEA telemedicine rules, etc.). Use for 'what is the regulation / what changed / what's proposed' questions. Keyword query, 2-6 words works best.",
    input_schema: { type: "object", properties: { query: q("Keywords, e.g. 'remote physiologic monitoring physician fee schedule'") }, required: ["query"] },
    eager_input_streaming: true,
  },
  {
    name: "search_cfr",
    description:
      "Full-text search of the current Code of Federal Regulations (eCFR), e.g. 42 CFR (Medicare/Medicaid), 45 CFR (HIPAA), 21 CFR (FDA). Returns section citations and excerpts. Use to cite the actual regulatory text.",
    input_schema: { type: "object", properties: { query: q("Keywords, e.g. 'telehealth originating site'") }, required: ["query"] },
    eager_input_streaming: true,
  },
  {
    name: "search_pubmed",
    description:
      "Search PubMed (NIH/NLM) for peer-reviewed evidence: outcomes, cost-effectiveness, adoption studies. Returns titles, journals, dates and links (not abstracts).",
    input_schema: { type: "object", properties: { query: q("PubMed query, e.g. 'remote patient monitoring heart failure readmissions'") }, required: ["query"] },
    eager_input_streaming: true,
  },
  {
    name: "search_clinical_trials",
    description:
      "Search ClinicalTrials.gov for registered studies, to gauge clinical evidence maturity, competitors' trials, and sponsors in a space.",
    input_schema: { type: "object", properties: { query: q("Condition, intervention or product keywords") }, required: ["query"] },
    eager_input_streaming: true,
  },
  {
    name: "search_openfda",
    description:
      "Query openFDA. Datasets: device_510k (device clearances, search by device name), device_recall, drug_label (by generic drug name), drug_recall, adverse_events_device (MAUDE, by device generic name). Use for regulatory pathway precedents, competitor clearances, and safety signals.",
    input_schema: {
      type: "object",
      properties: {
        dataset: { type: "string", enum: Object.keys(FDA_DATASETS) },
        query: q("Short phrase matched against the dataset's name field, e.g. 'remote patient monitoring' or 'semaglutide'"),
      },
      required: ["dataset", "query"],
    },
    eager_input_streaming: true,
  },
  {
    name: "count_providers",
    description:
      "Count and sample providers or organizations in the CMS NPPES NPI Registry by specialty (taxonomy) and location. Use for rough market sizing and competitor/partner discovery, e.g. how many cardiologists in Austin, TX or how many home health agencies in Ohio.",
    input_schema: {
      type: "object",
      properties: {
        taxonomy: q("NUCC taxonomy description, e.g. 'Cardiovascular Disease', 'Home Health', 'Federally Qualified Health Center', 'Psychiatry'"),
        city: q("City name (optional)"),
        state: q("Two-letter state code (optional)"),
        organization: { type: "boolean", description: "true for organizations (NPI-2), false for individual clinicians (NPI-1); omit for both" },
      },
      required: ["taxonomy"],
    },
    eager_input_streaming: true,
  },
];

/** Official domains the server-side web search may read (CMS fact sheets, CDC stats, OIG opinions...). */
export const OFFICIAL_DOMAINS = [
  "cms.gov",
  "medicare.gov",
  "medicaid.gov",
  "hhs.gov",
  "cdc.gov",
  "fda.gov",
  "nih.gov",
  "ahrq.gov",
  "hrsa.gov",
  "healthit.gov",
  "samhsa.gov",
  "census.gov",
  "bls.gov",
  "gao.gov",
  "congress.gov",
  "ftc.gov",
  "dea.gov",
  "va.gov",
  "medpac.gov",
  "macpac.gov",
];

export const TOOL_LABELS: Record<string, string> = {
  search_federal_register: "Federal Register",
  search_cfr: "eCFR",
  search_pubmed: "PubMed",
  search_clinical_trials: "ClinicalTrials.gov",
  search_openfda: "openFDA",
  count_providers: "NPI Registry",
  web_search: "official .gov sites",
};

const str = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);

/** Validate the model's (possibly eagerly-streamed) input, then run the tool. Never throws. */
export async function runEvidenceTool(name: string, input: unknown): Promise<ToolOutcome & { isError?: boolean }> {
  const a = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  try {
    switch (name) {
      case "search_federal_register":
      case "search_cfr":
      case "search_pubmed":
      case "search_clinical_trials": {
        const query = str(a.query);
        if (!query) return { text: "INVALID_INPUT: 'query' (non-empty string) is required.", sources: [], isError: true };
        const fn = { search_federal_register: federalRegister, search_cfr: ecfr, search_pubmed: pubmed, search_clinical_trials: clinicalTrials }[name];
        return await fn(query);
      }
      case "search_openfda": {
        const query = str(a.query);
        const dataset = str(a.dataset, 40);
        if (!query || !dataset || !(dataset in FDA_DATASETS))
          return { text: `INVALID_INPUT: need 'query' and 'dataset' in ${Object.keys(FDA_DATASETS).join(", ")}.`, sources: [], isError: true };
        return await openFDA(dataset, query);
      }
      case "count_providers": {
        const taxonomy = str(a.taxonomy, 120);
        if (!taxonomy) return { text: "INVALID_INPUT: 'taxonomy' is required.", sources: [], isError: true };
        const state = str(a.state, 2)?.toUpperCase();
        return await npiProviders({
          taxonomy,
          city: str(a.city, 80),
          state,
          organization: typeof a.organization === "boolean" ? a.organization : undefined,
        });
      }
      default:
        return { text: `Unknown tool ${name}.`, sources: [], isError: true };
    }
  } catch (err) {
    return { text: `Lookup failed: ${err instanceof Error ? err.message : String(err)}. Answer without this source and say so.`, sources: [], isError: true };
  }
}
