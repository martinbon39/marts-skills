---
name: pr-review
description: Fresh-context review of a diff or PR against explicit criteria, by an agent that did not write the code — correctness first, then the two classes tests miss (duplicated abstractions, defensive-fallback creep), then project rule compliance. Use when asked to review a PR/branch/diff, before merging anything nontrivial, or as the verify step of a change when no test can express the criterion.
---

# pr-review — someone who didn't write it reads it

## Inputs
The diff (`gh pr diff <n>` or `git diff <base>...<head>`), the spec/PR body, the project's rules (CLAUDE.md/AGENTS.md "don't" list, change-control procedures, verification docs). NOT the author's reasoning or transcript — a reviewer who reads the implementer's rationale inherits its blind spots. Run it as a fresh-context sub-agent (e.g. a read-only reviewer) or a new session that did not write the code.

## Procedure
1. Read the spec first; write down in 3 lines what you'd expect the diff to contain. Then read the diff. Divergence between the two is the first finding.
2. Correctness: trace each changed path with one concrete input → expected output; look for off-by-one, null/empty, error paths, concurrency, migrations/rollback, security boundaries (auth, tenancy, row-level security, secrets).
3. The classes tests miss: (a) a new abstraction that duplicates an existing one — grep for the concept; (b) try/catch, defaults, or fallbacks that hide a design problem instead of fixing it; (c) a bypass of the repo's "One way" rules or a new comment justifying a workaround. A finding that will recur gets a proposed check (see the `gardener` skill's correction ladder), not just a fix.
4. Project rule compliance: everything the project's CLAUDE.md/AGENTS.md/skills make mandatory (for example: an audit row for every LLM call, row-level security on every tenant table, applied migrations are immutable, a changelog line when quality paths change, every deployment topology green).
5. Verification evidence: does the PR body paste real output showing what was run, what passed and whether the behavior is correct? If not, that's a finding, not a formality.

For breadth on large diffs, use a multi-pass review (find, then adversarially verify each finding) such as `/code-review`, and then apply judgment on what survives.

## Output contract
Findings ranked by severity, each: file:line · what breaks (concrete scenario) · suggested fix · confidence. Then a one-line verdict: MERGEABLE / MERGEABLE AFTER (list) / NOT MERGEABLE. No praise, no restating the diff.
