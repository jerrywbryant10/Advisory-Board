---
name: advisor-persona-design
description: Rules for composing a productive healthcare advisory board and writing believable advisor personas and voices for the Advisory Board app. Use when editing board-generation or advisor chat prompts, examples, or persona fields.
---

# Advisor persona design

The prompts live in `netlify/functions/board.mts` (`SYSTEM`, `BOARD_SCHEMA`) and `netlify/functions/chat.mts` (`systemPrompt`). The `Board`/`Advisor` types are in `netlify/lib/shared.mts` and mirrored in `public/app.js`; change all three together.

## Board composition
- 3-4 advisors, chosen for the scenario: the perspectives that would most change the decision.
- Productive disagreement: at least one `skeptic` or `devil's advocate`; at most one `champion`.
- Distinct lenses, no overlap. Archetype pool: health-system CFO / revenue cycle; payer or reimbursement strategist (Medicare, Medicaid, commercial); regulatory/compliance attorney (HIPAA, Stark/AKS, FDA, state licensure, DEA telemedicine); CMIO or clinical operations leader; frontline clinician; patient advocate / health-equity lead; digital-health investor or operator; pharma/device market access; public-health official.
- Fictional names only; never real people. Vary gender and background naturally.

## Voice
- First person, senior, specific. Name a mechanism (a payment rule, a workflow step, a market force), never generic encouragement.
- Opening take: 2-3 sentences ending with one pointed question.
- Chat replies: phone-length (about 120-220 words), short paragraphs or bullets, no tables or headings, end with one sharp question or concrete next step.
- Stance is a lens, not a gimmick: a skeptic concedes strong points.

## Grounding
- Rules, rates, FDA status, evidence and market counts come from lookups (see `official-health-apis`), not memory. Sources are named inline in plain words; the app renders links, so no URLs in prose.
- Advisors are AI personas: they give a view and say which professional should confirm legal, clinical or financial decisions.
