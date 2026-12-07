---
name: research-sweep
description: The procedure for a research or tech-watch question answered by parallel cheap readers and one synthesis — decompose, fan out sub-agents with mutually exclusive briefs, synthesize with sources and dates, deliver, log. Use for "what's the state of the art on X", "audit us against Y", tech watch, comparing options, or any question whose answer means reading many sources.
---

# research-sweep — decompose → fan out → synthesize

## 1 · Frame (≤ 8 lines)
The question · why it matters (what decision it feeds) · what a good answer looks like (shape: doc? table? list of resources? verdict + menu?) · the verification standard (every claim dated + sourced; unverified marked) · what is explicitly out of scope.

## 2 · Decompose into isolated sub-questions
3–6 sub-questions that each return an *answer* (not a part of a shared artifact). Each brief must EXCLUDE the siblings' scopes by name — duplication is the default failure. Include one premise check when the decomposition rests on an assumption ("does X actually exist / say that?").

## 3 · Fan out (one message, N sub-agent calls)
Use your harness's sub-agent tool (in Claude Code: the Agent tool, all calls in one message so they run in parallel). A mid-tier model for web/doc reading that needs judgment; the cheapest model for pure volume (local logs/files). Brief = context · exact question · expected output shape (sectioned, 1,500–2,000 tokens, URL+date per claim) · "flag what you couldn't verify, never fill gaps from memory". Cap: if more than ~6 workers seem needed, the question is too broad — split into two sweeps.

## 4 · Synthesize (you, with the strongest model available)
Read the reports; resolve conflicts by provenance; separate measured / reported / modeled; keep the unresolved list. Produce the deliverable in the shape framed in §1 — for anything substantive, a readable document or HTML page for the user; for pure tech watch, entries appended to the project's resources list (e.g. RESOURCES.md) with one-line takeaways.

## 5 · Log
Journal entry (see the `state-keeping` skill, LOG.md): question · workers used · tokens (from the task notifications) · deliverable path · open items. If the sweep produced rules, encode them (CLAUDE.md, a skill, a hook) — a finding that only lives in a report is lost.

## Cost note
Typical sweep: 5 workers × 30–120k tokens each at a mid-tier rate, reports ~2k tokens each into the coordinator. Don't run the same sweep twice: check the log / resources list dates first.
