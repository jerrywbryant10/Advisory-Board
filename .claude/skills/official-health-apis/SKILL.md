---
name: official-health-apis
description: Verified reference for the free, keyless official US healthcare APIs used for evidence lookups — Federal Register, eCFR, PubMed E-utilities, ClinicalTrials.gov v2, openFDA, CMS NPPES NPI Registry — with endpoints, parameters, response shapes and quirks. Use when choosing, calling or debugging an official data source.
---

# Official health data APIs

All are free and need no key at low volume. Live shapes were verified in Dec 2026. Implementations are in `netlify/lib/evidence.mts`.

| Source | Endpoint | Key params | Results at | Link to show |
|---|---|---|---|---|
| Federal Register | `https://www.federalregister.gov/api/v1/documents.json` | `conditions[term]`, `per_page`, `order=relevance` (`newest` drifts off-topic), repeated `fields[]=` | `results[]`: `title, publication_date, html_url, abstract, agencies[].name, type`; `count` | `html_url` |
| eCFR search | `https://www.ecfr.gov/api/search/v1/results` | `query`, `per_page` | `results[]`: `hierarchy.{title,part,section}`, `headings.section` (contains `<strong>` HTML), `full_text_excerpt`, `starts_on`, `ends_on` | `https://www.ecfr.gov/current/title-{t}/section-{s}` |
| PubMed | `esearch.fcgi?db=pubmed&term=&retmode=json&sort=relevance` then `esummary.fcgi?db=pubmed&id=a,b&retmode=json` (base `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/`) | `retmax` | esearch `esearchresult.idlist`; esummary `result[id].{title,fulljournalname,pubdate,pubtype}` | `https://pubmed.ncbi.nlm.nih.gov/{id}/` |
| ClinicalTrials.gov | `https://clinicaltrials.gov/api/v2/studies` | `query.term`, `pageSize`, `countTotal=true`, `fields=NCTId,BriefTitle,...` | `studies[].protocolSection.{identificationModule.nctId, statusModule.overallStatus, designModule.phases, sponsorCollaboratorsModule.leadSponsor.name}`; `totalCount` | `https://clinicaltrials.gov/study/{nctId}` |
| openFDA | `https://api.fda.gov/{device/510k,device/enforcement,device/event,drug/label,drug/enforcement}.json` | `search=field:"phrase"`, `limit` | `meta.results.total`, `results[]` | 510(k): `accessdata.fda.gov/.../pmn.cfm?ID={k_number}`; labels: DailyMed `setid` |
| NPPES NPI | `https://npiregistry.cms.hhs.gov/api/` | `version=2.1` (required), `taxonomy_description`, `city`, `state`, `enumeration_type=NPI-1|NPI-2`, `limit` ≤ 200 | `result_count`, `results[].{number, basic, addresses[], taxonomies[]}` | `https://npiregistry.cms.hhs.gov/search` |

## Quirks
- **eCFR** returns historical versions of the same section. Dedupe by title+section and prefer `ends_on: null` (current). Strip HTML from headings and excerpts.
- **openFDA** returns HTTP 404 for zero matches; treat it as "no results", not an error. Data is unvalidated; say so.
- **NPPES** caps a query at 200 records; report "at least N" when you hit the cap. Taxonomy uses NUCC descriptions (e.g. "Cardiovascular Disease", "Home Health").
- **PubMed** esummary gives no abstracts; use `efetch` with `rettype=abstract` if abstracts are needed. NCBI asks for ≤3 requests/s without a key.
- Always set a timeout (8 s in `evidence.mts`) and degrade gracefully: the advisor answers without the source and says so.

## Candidates not yet wired in
Regulations.gov (free api.data.gov key), data.cms.gov datasets (IDs change; resolve via the catalog), CDC data.cdc.gov (Socrata, dataset-specific), Census ACS (optional free key). Server-side `web_search` restricted to `.gov` domains (`OFFICIAL_DOMAINS` in `evidence.mts`) covers CMS fact sheets, OIG reports and CDC pages without an API.

## Testing from a sandbox
If the sandbox network blocks these hosts, check response shapes through an approved fetch tool, then encode them as fixtures in `scripts/test-evidence.mts`.
