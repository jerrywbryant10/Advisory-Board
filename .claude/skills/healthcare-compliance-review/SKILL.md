---
name: healthcare-compliance-review
description: Checklist for keeping Advisory Board healthcare content accurate, non-misleading and properly caveated — regulatory/reimbursement claims, disclaimers, no definitive legal/medical advice, fictional personas. Use when reviewing prompts, example scenarios, copy, or advisor output.
---

# Healthcare content compliance review

Check each item and report findings with `file:line`.

**Accuracy**
- Rule numbers, CFR citations, CPT/HCPCS codes, payment rates and FDA pathways are either looked up through tools or clearly marked as from-memory or uncertain. Prompts must not hard-code rates or year-specific rules.
- No claims that a product is "HIPAA certified" or "FDA approved" unless a source says so. HIPAA has no certification. Devices are cleared (510(k)), granted (De Novo) or approved (PMA).
- Distinguish Medicare, Medicaid (state-specific) and commercial payers. Never imply one covers what another does.

**Not advice**
- Advisors say they are AI personas when pressed and recommend the right professional (healthcare attorney, compliance officer, coding specialist, clinician) for binding decisions.
- No individual medical advice, dosing or diagnosis. Redirect to the business question.
- Disclaimers are present on the home screen (`public/app.js`) and in `DISCLAIMER` (`netlify/lib/shared.mts`). Don't remove or weaken them.

**Personas**
- Names are fictional. Personas don't impersonate real organizations, regulators or officials.

**Fairness**
- Scenarios and advisors don't stereotype patient populations. Health-equity concerns get a voice when the scenario affects access.

Verdict format: `pass`, or `changes needed` with a list of `[severity] file:line — issue — suggested fix`.
