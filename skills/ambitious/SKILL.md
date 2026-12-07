---
name: ambitious
description: Turns a task into the most ambitious version Claude can actually deliver and verify, then works through rounds that raise the bar, each one proven by an outside check, until the bar stops rising or a cap is hit. Built to run under /goal, whose judge only reads the conversation, so every round prints a scoreboard with real evidence. Use when the user says "be ambitious", "/ambitious", "raise the bar", "aim higher", "push it all the way", "the best possible version", "don't stop until", or pairs a /goal with a demand for the best possible result. Not for a quick answer or a one-line fix where the ceiling is obvious.
metadata:
  sources: https://github.com/robonuggets/be-ambitious (MIT, after Felix Rieseberg, 13 Oct 2026) · https://code.claude.com/docs/en/goal · https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents · https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-1
---

# ambitious: aim for the best version, prove each step, stop on evidence

The user asked for the best result possible. On its own that wish fails in two ways. Claude builds the smallest
thing that satisfies the literal request, or it loops forever on a goal like "perfect" that no check can prove.
This skill turns the wish into a **bar**: a list of hard criteria, each with a check, which goes up every time it is met.
Work stops when raising the bar again no longer produces anything worth doing, or when a cap is reached. It never stops
because Claude felt finished.

The rest of this file is the procedure. Follow it in order.

## Rules that hold throughout

1. **Better, not bigger.** Ambition raises the outcome, the standard or the perspectives. A new criterion must make
   the result better for the person it serves. More features, more files or side quests do not count. A raise that
   only adds volume is rejected.
2. **The evidence is in the transcript.** The /goal judge is a small model that reads only the conversation. It runs
   no commands and reads no files. A criterion is met only when the output that proves it (test result, measurement,
   screenshot path plus what it shows, verifier verdict) is pasted in this conversation during this session. Before you
   claim progress, check each claim against a tool result from this session.
3. **Someone other than you judges.** A test, a benchmark, a measurement, a reproduction, held-out data, or a
   fresh-context subagent that did not write the work. Self-assessment is never evidence.
4. **Never weaken the check.** Do not edit or delete existing tests to make them pass, relax a target after the fact,
   or hardcode for the checker. If a check looks wrong, say why in the report and leave it as it is. A missed hard target reported with
   real numbers is a good result. A faked pass is the only real failure.
5. **Ambition raises the standard, not the permissions.** Deploys, pushes, sends, deletes, spending money, or
   replacing what the user asked for with something else all need the user's go-ahead, as they normally would.
   Everything else needs no confirmation.
6. **Act like the expert. Talking like one does not count.** When another field is brought in, use its methods and
   tools: a statistician fits a model, a performance engineer takes a trace, an editor cuts. Changing the vocabulary
   while keeping the same method is role play.
7. **The user is not watching in real time.** Do not stop to ask for permission you do not need, and do not end a
   turn on a plan. If the context fills up, finish the current round and compact. The bar file (step 2) is the resume
   point, so a full context is never a reason to stop.

## Step 0: is there a goal?

- **Invoked with an active /goal**: the condition sets the scope. Read it and go to step 1.
- **Invoked without /goal**: do steps 1 and 2, then print the /goal line from step 2 so the user can paste it
  for unattended work, and keep working without waiting for it. `/goal` judges only after a turn ends and skills load
  only at the start of a message, so the reliable order is `/ambitious <task>` first and `/goal` second. Pasting a goal
  that names the skill also works.
- **No task given**: use the user's last request. If there is none, ask for it in one line and stop.

## Step 1: frame (one short message, then act)

Answer these in a few lines each, no essay:

1. **The goal behind the goal.** What should happen next because of this work? (A crash fix → "people can always
   log in".)
2. **Altitude ladder**, 3 rungs: (a) do the task with proof; (b) remove the cause or the whole class of problem,
   beyond this one instance; (c) the lasting version: a check, budget or monitor that keeps it true without anyone
   asking. Pick the highest rung that has an outside judge and fits the access available. If a rung has no outside
   judge, step down one.
3. **Depth.** (i) What would a top professional do here that the request does not ask for? (ii) What is the rawest
   material they would start from (logs, traces, raw data, the real app, the source), rather than the digested
   summary? (iii) Which methods and tools would they use? (iv) What, other than me, would prove it is right?
4. **Range**, only if the result has to convince people or the obvious field has run out of ideas. Restate the
   task as verbs ("convince busy people of a cause and effect in 30 minutes"), then assemble a team of 2 or 3
   fields. For each, name the job it does and the tool it uses, and give it its own subagent when the job is
   reading or producing. Skip Range for a narrow problem with one right answer.
5. **Unreasonable target.** Set a specific number well beyond the request (asked for 5 s, aim for 200 ms) and treat
   it as reachable. Specific hard goals beat "do your best".
6. **What is missing.** Data, access, tools: mark each as present or missing. Install what can be installed. For
   access only the user can give, name it and what it would unlock, then work on everything else.

## Step 2: write the bar (the progress file)

The bar lives in `<repo root>/.ambition/<slug>.json` and is excluded from git automatically. Shell variables do not
carry over between Bash calls, so write the full script path in every call:

```bash
python3 ~/.claude/skills/ambitious/scripts/bar.py init <slug> "<goal behind the goal>" --rung <a|b|c> --max-rounds 8
python3 ~/.claude/skills/ambitious/scripts/bar.py add <slug> "<criterion>" --check "<exact command or procedure>" --target "<number/state>"
```

Below, `bar.py` stands for `python3 ~/.claude/skills/ambitious/scripts/bar.py`.

Start with 4 to 8 criteria. Each one is a pass/fail check against a target, and someone other than you can run it.
Examples: `npm test` exits 0 · Lighthouse LCP < 1.2 s median of 5 · 0 layout problems on 9 viewports · a fresh
reviewer finds no correctness gaps · the claimed result reproduces on held-out data. Include one criterion that only
a top expert would think of. If the work touches tests, add "`git diff --stat <start>.. -- <test paths>` shows no
existing test modified".

**Baseline**: run every check once, before changing anything. Record each result with `bar.py pass|fail <slug>
<id> --evidence "<output>"`, then `bar.py round <slug>`. This first `round` closes the baseline and does not count as
a round.

The /goal line to give the user (adapt the task, keep the structure). It points at the script's own output because
the judge can check that text and cannot check claims:

```
/goal Using the ambitious skill on <task>: the last message is an AMBITION REPORT that pastes the output of
`bar.py status <slug>` showing "VERDICT: DONE" or "VERDICT: STOPPED — <reason>", followed by the `bar.py show <slug>`
board in which every PASS carries pasted evidence.
```

## Step 3: rounds (repeat)

Each round:

1. **Biggest gap first.** Take the open criterion with the most impact on the goal behind the goal. Go to the raw
   material and find the cause before fixing anything.
2. **Do the work** the way the field's best would (rule 6). Delegate heavy reading to subagents and keep the judgment
   for yourself.
3. **Measure again** with the criterion's own check and record the result: `bar.py pass|fail <slug> <id> --evidence
   "<pasted output>"`. A single word is refused. If a criterion needs something only the user can give, mark it
   `bar.py block <slug> <id> --reason "<what, and what it unlocks>"` and move on.
4. **Close the round**: `bar.py round <slug>`. If a measured number improved without a criterion flipping, add
   `--improved "<before → after>"`. The board it prints is what the judge sees.

When every criterion passes, keep going with a **raise-the-bar pass**:

1. Run a **fresh verifier** on the current state: a read-only verifier sub-agent if you have one (optional), otherwise a
   read-only general-purpose subagent given the bar's checks. Record its verdict: `bar.py verify <slug> PASS|FAIL
   --evidence "<its verdict line>"`. Its verdict counts as evidence and your own opinion does not. Any later
   `pass`, `fail`, `add` or `retarget` makes the verdict stale, so run the verifier here and before the final report,
   not in the middle of rounds.
2. Give a fresh-context subagent (one that did not write the work) the task, the bar and the result, and ask: *"What
   would make this result clearly better for its user, the way the best person in this field would do it? Report
   only gaps that change the outcome or correctness, ranked, at most 5. Skip style and add-ons."* A reviewer asked
   for problems always finds some. Keep the items that make the result better and reject the ones that only add
   volume (rule 1).
3. Record the pass: `bar.py raise <slug> --evidence "<reviewer's top line>" --note "<kept what and why, or why
   nothing>"`. Then add each kept item with `add`, tighten any target that was met with a wide margin using
   `bar.py retarget <slug> <id> --target "<harder>"`, and climb a rung with `bar.py rung <slug> b|c` if the next rung
   has an outside judge and fits your access. The script counts what each pass added, so you never declare the
   number yourself.
4. Run rounds again. You cannot raise twice in a row without closing a round in between.

## Step 4: stop rule (the script decides, not a feeling)

`bar.py status <slug>` exits 0 when it is time to stop and 3 to continue:

- **DONE**: every criterion passes, the verifier returned PASS on this exact state, and the **last two raise-the-bar
  passes added nothing** (diminishing returns).
- **STOPPED: round cap**: `--max-rounds` reached.
- **STOPPED: no progress**: two rounds in a row with no newly passing criterion and no measured improvement. Report
  the state and what would get past the wall.
- **STOPPED: blocked**: every open criterion is blocked on something only the user can give.

Before ending any turn, read your last paragraph. If it is a plan, or a promise of work not done yet, do that work now
with tool calls. End a turn only on one of these four verdicts, or on a question only the user can answer.

## Step 5: the final report

Run the verifier again if the state changed since the last one, then write the last message:

1. `AMBITION REPORT`, then the pasted output of `bar.py status <slug>` and `bar.py show <slug>`.
2. The goal behind the goal and the rung reached.
3. Targets missed, with real numbers and what it would take to reach them.
4. What only a human can check (taste, a real device, a send), as a short checklist.
5. Improvements spotted outside the scope, as suggestions you did not act on.
6. One line on the practices applied, with 2 or 3 sources if research was done.

If the repo keeps a status or changelog file, append the outcome there.

## A short example

`/ambitious our marketing site takes 8 s to load, speed it up`, then the /goal line.

- Goal behind the goal: visitors never leave because the site is slow. Rung c: a performance budget on every deploy.
- Depth: start from a real trace (Lighthouse ×5, WebPageTest waterfall, bundle analyzer), not guesses. Target: LCP <
  1.2 s, first useful content around 200 ms, against 8 s now.
- Bar: LCP median · JS bundle < 150 kB · CLS < 0.05 · the CI budget fails on a deliberately bloated commit.
- Baseline: LCP 7.9 s, all ✗. Round 1: the biggest cause is a 2.1 MB hero image. Fixed and re-measured at 3.4 s,
  recorded with `--improved "LCP 7.9 s → 3.4 s"`. Round 2…
- All ✓, verifier PASS. Raise 1: the reviewer notes mobile 4G was never measured, so that becomes a new criterion and
  more rounds follow. Raise 2: +0, round, raise 3: +0, verifier PASS on that state → `VERDICT: DONE`, report.

## Credits

After robonuggets/be-ambitious (MIT, https://github.com/robonuggets/be-ambitious), itself after Felix Rieseberg's "be ambitious" prompt (13 Oct 2026). The bar script and the /goal integration are original to this skill.
