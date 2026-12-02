// Offline test of evidence tool formatting with fixture API responses: node --experimental-strip-types --no-warnings scripts/test-evidence.mts
import { runEvidenceTool } from "../netlify/lib/evidence.mts";
const fx: Record<string, any> = {
  "www.federalregister.gov": { count: 2, results: [{ title: "Special Registrations for Telemedicine", publication_date: "2026-12-02", html_url: "https://www.federalregister.gov/documents/2026/12/02/x", abstract: "The Ryan Haight Act...", agencies: [{ name: "Drug Enforcement Administration" }], type: "Rule" }] },
  "www.ecfr.gov": { results: [
    { starts_on: "2022-01-01", ends_on: "2022-11-17", hierarchy: { title: "42", part: "410", section: "410.78" }, headings: { chapter: "CMS", section: "<strong>Telehealth</strong> services." }, full_text_excerpt: "from an <strong>originating</strong> site" },
    { starts_on: "2024-12-09", ends_on: null, hierarchy: { title: "42", part: "410", section: "410.78" }, headings: { chapter: "CMS", section: "Telehealth services." }, full_text_excerpt: "current text" } ] },
  "npiregistry.cms.hhs.gov": { result_count: 1, results: [{ number: "1932307261", basic: { first_name: "WILLIAM", last_name: "ABIDE", credential: "M.D." }, addresses: [{ address_purpose: "LOCATION", city: "SAN MARCOS", state: "TX" }], taxonomies: [{ desc: "Internal Medicine, Cardiovascular Disease", primary: true }] }] },
  "api.fda.gov": { meta: { results: { total: 15 } }, results: [{ k_number: "K211822", device_name: "LifePath Remote Patient Monitoring Platform", applicant: "Elastic Care", decision_description: "Substantially Equivalent", decision_date: "2022-02-03", openfda: { device_class: "2" } }] },
};
globalThis.fetch = (async (url: string) => {
  const h = new URL(url).hostname;
  if (h === "clinicaltrials.gov") return new Response("down", { status: 503 });
  return Response.json(fx[h]);
}) as any;
for (const [n, i] of [["search_federal_register", { query: "telemedicine" }], ["search_cfr", { query: "telehealth" }], ["count_providers", { taxonomy: "Cardiovascular Disease", state: "tx" }], ["search_openfda", { dataset: "device_510k", query: "remote patient monitoring" }], ["search_clinical_trials", { query: "x" }], ["search_cfr", {}]] as const) {
  const r = await runEvidenceTool(n, i);
  console.log(`== ${n}`, r.isError ? "(error)" : "", "\n" + r.text.slice(0, 300), "\n sources:", r.sources.map(s => s.url));
}
