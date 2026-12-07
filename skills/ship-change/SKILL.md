---
name: ship-change
description: The procedure for shipping a code change end-to-end as a small control graph — spec, plan, implement, independent verify, simplify, PR, log. Use when asked to implement/fix/ship something nontrivial (more than a one-line edit) in a repo. Not for exploration or questions.
---

# ship-change — plan → implement → verify → simplify → PR

The graph (each node has an input, an output contract, and a gate):

```
spec ──▶ plan ──▶ implement ──▶ VERIFY (other agent) ──▶ simplify ──▶ PR ──▶ LOG
                      ▲              │ FAILED
                      └──────────────┘  (max 2 loops, then stop & report)
```

## 0 · Spec (input contract)
Before touching code, write in ≤ 10 lines: goal · non-goals · definition of done (machine-checkable where possible: which verification levels must be green, which behavior must be observable) · files/areas expected to change · risks. If the request is too vague to write this, ask ONE question; otherwise state the assumption and proceed.

## 1 · Plan
Read STATUS.md and the top of LOG.md if they exist (`state-keeping` skill). Read the project's verify skill (`.claude/skills/verify/SKILL.md`, see `verify-setup`) to know which levels apply. Check the project's own procedures (change-control for migrations/security rules/env, notes on past failures) before designing. Delegate token-heavy reading to sub-agents. Output: a step list with the verify level per step. Branch: never on the default branch (`git switch -c <type>/<slug>` — in shared checkouts use a worktree instead).

## 2 · Implement
Small commits, explicit paths (`git add <paths>`, never `-A`). Tests: add or update them as needed; never weaken one just to turn it green. Run the fast level (lint/typecheck, `.claude/checks/check.sh all` if installed) yourself as you go; that is not verification, it's hygiene. Follow the repo's AGENTS.md "One way" section; new code gets no comments except a short WHY. If you were corrected during the task, run the correction ladder (`gardener` skill) before closing.

## 3 · Verify — a different agent
Spawn a fresh-context sub-agent (e.g. a read-only verifier) with: the spec, `git diff --stat` + the diff (or file list), and the path to the verify skill. It runs the levels the spec names and reports RAN / PASSED / CORRECT / NOT RUN. Rules: you don't run the verification yourself and call it done; you don't edit tests to make it green; if FAILED, fix and re-verify — **at most 2 loops**, then stop, record the state in LOG.md as `partial`, and hand back to the user.

## 4 · Simplify
With a fresh look (or `/simplify`): duplicated abstractions, defensive fallbacks papering over a design problem, dead code, comments explaining what instead of why or justifying a workaround (delete them and fix the code), a second way beside the repo's one way. Re-run the fast level and tests after simplification (a second verifier pass if the diff changed materially).

## 5 · PR
Title = the change in one line. Body: spec (goal / done), what changed, **verification** (paste the verifier's verdict block: RAN/PASSED/CORRECT/NOT RUN), residual risks, rollback note. Add any project-specific extras the repo requires (e.g. a changelog line, all deployment topologies green). `gh pr create`. Push only when the user has asked or the project protocol says so.

## 6 · Log
Append the LOG.md entry (What / Why / Verified / Result = kept · PR #). Refresh STATUS.md Now/Next. If a repo has neither file, see `state-keeping`.

## Output contract (what you report back)
≤ 15 lines: PR link · spec's definition of done and whether it's met · verifier verdict verbatim · what was NOT RUN and why · residual risks · what the user must decide (if anything).
