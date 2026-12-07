---
name: delusional
description: Rewrites the user's prompt into its delusional version, a target that sounds impossible (10x to 1000x, half the code gone, the whole class of problem gone, replace the foundation), then pursues it. The method is to measure the exact complaint first, explore without restraint on a disposable branch, hand over to another model or harness when one gives up, fan the bulk work out to cheap workers, and finally distill the proof into small diffs that can be merged. Use when the user says "be delusional", "delulu", "/delusional", "5000x better", "make it impossible", "boil the ocean", "10x/100x", "aim stupidly high", or wants the version of the request that would sound crazy to ask for. It goes further than `ambitious`, which raises the bar step by step. This skill starts at the bar no one would dare set. Not for a quick answer or a task where there is nothing to measure.
metadata:
  sources: Lauren Tan (poteto), "Your prompts should feel a little delusional" (X, 2026-12) · Theo (t3.gg), "Your prompts should feel delusional" (YouTube, 2026-12-05) · https://www.mindstudio.ai/blog/delusional-prompting-ai-agents/ · reuses ~/.claude/skills/ambitious/scripts/bar.py (install the `ambitious` skill alongside)
---

# delusional: ask for the impossible, measure, explore, distill

Models were trained on a world where a rewrite needed a team to maintain it. They underestimate what they can do
now, and they give up at +8 % on a problem that allowed −86 %. The user's prompt is the floor, not the target. This
skill does three things. It rewrites the prompt into a version that seems crazy, it gives the agent a way to measure
that version, and it lets the agent explore without restraint, because the result of the exploration is a **proof
that the target is possible**. The final deliverable is a separate, small, mergeable version of that proof.

## Rules (they hold throughout)

1. **The target is delusional, the evidence is not.** Every claim of progress comes from a measurement pasted in
   the transcript: a bench, a test, a size, a time, a count. "It should be faster" counts for nothing. Never weaken a
   check, and never touch an existing test to turn it green.
2. **Measure the exact complaint.** Write the bench for what the user actually lives through ("the reopen after
   sleep", not "the cold start"). Most failures of this kind of work come from optimizing a different metric than
   the one that hurts. Real data whenever possible: a copy of the real database, real threads, the real app.
3. **"It's impossible" is a hypothesis, not a conclusion.** It is rejected only by a measurement or by a hard
   constraint. Hard constraints are physics, a network or API limit, money, a legal limit and irreversibility. The
   architecture, "it would mean rewriting X" and "too much work" are not hard constraints. Rewriting X is allowed.
4. **Lucid delusion.** Before you set off, give a 1–10 rating of how insane the target is and the single cost that
   counts most. If a real trade-off appears (data loss, a broken contract with users, a real money cost), cut the
   scope and say so. Do not bluff.
5. **Delusion does not raise permissions.** Deploy, push to main, delete outside the exploration branch, send,
   spend: all of that is still the user's call. Exploration happens in a separate **git worktree**
   (`git worktree add ../<repo>-delulu-<slug> -b delulu/<slug>`), never in the shared checkout, which other sessions
   use too.
6. **Budget announced up front.** At most N workers (default 6, fewer if the machine has under 12 GB of free memory), M rounds
   (default 10) and a time limit. Two rounds with no measured progress → hand over to another model (step 4) once,
   then stop and report. A delusional prompt without a stop condition is just an unbounded bill.

## Step 1: rewrite the prompt (one message, then act at once)

Print a `PROMPT DELUSIONAL` block with:

- **The user's prompt**, verbatim.
- **The goal behind it**: what changes in the user's life if this works?
- **Three scales**: *reasonable* (what any agent would have done), *ambitious* (×3–×10), *delusional*. The
  delusional version takes the whole class of problem rather than the instance, and the number nobody would dare to
  ask for. Choose its form among:
  - ×10…×1000 on the metric (time, size, cost, bytes over the network, flakiness);
  - delete half (code, tests, dependencies, steps) without breaking anything;
  - turn the whole history into a check (every bug ever fixed → a property test or an eval);
  - replace the foundation (our own tool instead of git/the library/the framework, if the bench says it is worth
    it);
  - prove it formally, or find the counterexample.
- **The target chosen**: the delusional one, written as a number and a command that measures it.
- **Insanity rating /10** and the hard constraint that could kill it (rule 4).

Then write the bar with the `ambitious` script, which is the same tool for the same job:

```bash
python3 ~/.claude/skills/ambitious/scripts/bar.py init <slug> "<goal behind it>" --rung c --max-rounds 10
python3 ~/.claude/skills/ambitious/scripts/bar.py add <slug> "<delusional metric>" --check "<command>" --target "<number>"
python3 ~/.claude/skills/ambitious/scripts/bar.py add <slug> "nothing breaks" --check "<test suite / verify>" --target "exit 0, no existing test modified"
```

Under /goal, give the same line as in `ambitious` (the judge reads `bar.py status`).

## Step 2: build the measurement before touching anything

1. If no bench exists for the exact complaint, writing it **is** the first deliverable: a script in the repo, on
   real data, repeatable (median of 5), whose output is pasted in the transcript.
2. Baseline: run every check and record it (`bar.py pass|fail … --evidence`, then `bar.py round`).
3. Give the agents everything they need to verify themselves: launch the app, a simulator, a browser, a copy of
   the database. Anything missing → install it, or name it for the user and carry on with the rest.

## Step 3: explore without restraint (worktree `delulu/<slug>`)

- **Volume goes to the swarm.** Classifying 2,000 tests, auditing 300 files, trying 20 approaches: fan out to cheap
  workers. Spawn sub-agents with your harness's agent tool (in Claude Code: the Agent/Task tool, a cheap model
  for volume, a mid-size one for judgement), or separate sessions/worktrees for long work. Each worker gets a self-contained brief, an exclusive scope and a deliverable.
  Parallel builds and benches are serialized (one runner at a time on a shared machine).
- **Ideas from several minds.** For the hypotheses ("where do the bytes go?"), run 2–3 independent agents, ideally
  different models, and keep the hypotheses the bench confirms.
- **Slop is allowed here.** A 36,000-line diff that proves −86 % is a success of this step. It will not be merged
  as it stands.
- Every round: measure, `bar.py pass|fail`, `bar.py round [--improved "before → after"]`.

## Step 4: when one model gives up, another takes over

A model's ceiling is not the problem's ceiling. On a plateau (two rounds without progress), before concluding:

1. Ask the one that gave up: "What did you **not** measure? Which constraint did you assume without testing it?"
   It often answers that it was measuring the wrong thing (back to step 2).
2. Hand over to another model or harness, with the bench, the bar and the existing worktree. Start a fresh session of another model or harness (or the strongest model if you are not already on it) with the brief: "take the
   worktree, reuse it if it is good or throw it away and start over, target X measured by Y". Read its result when it
   reports, never by polling every 10 s. Close the session as soon as it has reported.
3. Still flat after the handover → `STOPPED: no progress`, report the real numbers and what would get past the wall.

## Step 5: distill (the deliverable)

The proof says *it is possible*. Now find the **few diffs that carry most of the gain**:

1. Break the exploration diff into independent ideas and measure each one on its own: what fraction of the gain
   does it bring, and how many lines does it cost?
2. Rebuild from `main`, in a clean worktree, the smallest diff that gets ≥ 70 % of the gain (example: 300 lines
   for −68 %, against 36,000 lines for −86 %). Same bench, same tests, and a fresh-context sub-agent that did
   not write it (e.g. a read-only verifier).
3. The rest of the ideas → a list of follow-up PRs, each with its measured gain. Offer to launch them in parallel
   (one worker per PR, each in its own worktree).
4. The exploration branch stays as a reference. Never push it to main.

## Step 6: report

`DELUSIONAL REPORT`:
1. The `PROMPT DELUSIONAL` block (reasonable / ambitious / delusional) and the target reached, measured: start →
   best explored → distilled.
2. The pasted output of `bar.py status <slug>` and `bar.py show <slug>`.
3. Which models and harnesses tried, and who broke through the plateau.
4. The mergeable diff (worktree, branch, size, gain), the follow-up PRs, and what only the user can decide (merge,
   deploy, a real device).
5. Clean-up: every worker closed, every worktree listed (keep or delete: the user decides), no dev server still
   running.
6. If the repo keeps a status or changelog file, append the result there.

## Three rewrites, as examples (from the public talk credited below)

- "the tests are flaky" → *delete every test that gives no clear signal, at least half, the suite 3× faster, 0
  flakes over 20 runs* (bench: `time` + 20 CI runs; swarm of Haiku workers to classify the tests).
- "the thread takes too long to load on mobile" → *< 300 kB to open any real thread, −80 % in total* (bench: bytes
  over the network on 7 real threads copied from the database).
- "the app is slow to reopen" → *reopen after sleep < 700 ms, against 4.5 s* (bench: **warm** resume on a
  simulator, not cold start; if Opus tops out at 8 %, hand over to another model, then distill).

## Credits

Idea and framing from Lauren Tan (poteto), "Your prompts should feel a little delusional", and Theo (t3.gg), "Your prompts should feel delusional" (YouTube, 2026-12-05). Requires the `ambitious` skill for its bar script.
