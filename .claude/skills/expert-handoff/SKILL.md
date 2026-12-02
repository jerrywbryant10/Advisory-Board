---
name: expert-handoff
description: Standard report every Advisory Board agent returns to the orchestrator, and the rules for handing work to another expert. Use at the end of every delegated task.
---

# Expert handoff protocol

Experts do not call other agents. All work moves **through the orchestrator**: you return a report, and the orchestrator decides who acts next.

End every task with this report (keep it tight; the orchestrator reads all of them):

```markdown
## Result: <done | partial | blocked>
**Task:** <one line>
**Changed:** <file paths, or "none">
**Summary:** <2-5 bullets of what you did and decided>
**Verification:** <commands run and their outcome, or "not run: <reason>">
**Open questions:** <decisions only the user or orchestrator can make, or "none">
**Handoffs:**
- to: <agent-name> | need: <what they must do> | context: <the facts/contract they need, pasted in full>
```

Rules:
- Stay inside the files your brief gives you. If a fix belongs to another owner, describe it under **Handoffs** instead of editing their file.
- A handoff must be self-contained: the receiving expert will not see your work except through what you write in `context`.
- Report failures plainly. A failed test is `partial` or `blocked`, never `done`.
- Never commit or push unless the brief says to; the orchestrator integrates.
