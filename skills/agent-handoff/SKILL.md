---
name: agent-handoff
description: >
  Write a self-contained handoff brief / prompt that another agent (or a person) can
  execute end-to-end without your conversation context. Use it WHENEVER the user wants
  to delegate or hand work off: "write me a prompt for another agent", "write a brief /
  instructions for a dev", "handoff", "hand-off document", "tell them to…" (third-person
  imperative = write it for someone else), "delegate the brainstorm / the code to another
  agent", "delegate this", "give this to someone to build", "turn our plan into a
  spec/ticket an agent can run", or when the user pre-announces it ("at the end, write me
  a handoff document"). Also reach for it when a chat answer has grown into a real plan
  the user will act on elsewhere, or when a session must stop mid-work and the state has
  to survive (recovery handoff). Handoffs come in bursts — after one lands, expect the
  next. The output is a portable brief, not a chat reply.
---

# Agent Handoff

You're packaging work so a **fresh executor** can run it. The receiver starts with **zero
memory of this conversation** — every assumption in your head has to be on the page or it
is lost. In practice the receiver is almost always a fresh agent session that will
run **unattended, possibly overnight, possibly in parallel with other sessions**. The user
gives essentially zero editorial feedback on brief prose: the only judgment that matters
is whether the execution lands. **Optimize for execution robustness, not for reading well.**

A handoff request is itself urgent. Don't queue it behind other ops for hours — write it
now, or say what must finish first and when the brief will land.

## The three failure modes to design against

1. **Missing context** — the executor doesn't know the goal, constraints, or where things
   live, so it guesses. Fix: self-contained brief + ordered sources of truth.
2. **Wrong anchors** — the brief cites a path, symbol, command, count, or number that is
   wrong or has rotted, so the executor acts on fiction. Fix: verify before you assert,
   and **teach procedures instead of freezing numbers** (below).
3. **Environment collisions** — the executor is correct but the *world* moves: a parallel
   session takes the migration number, commits land on its branch, a paid API key is
   empty, a doc contradicts reality. This killed or delayed more executions than bad prose
   ever did. Fix: the execution-robustness rules below.

## Before writing (in order)

1. **Sweep the whole conversation.** The user layers requirements in one-line drops long
   before saying "handoff" ("we need to separate employees from externals", "guardrails at
   the same time, right?"). List every decision/constraint the user made and enumerate them
   in the brief ("your 4 requirements, integrated: …"). Also sweep for the session's own
   incidents — reverted attempts, CI surprises, encoding traps, ordering constraints. Those
   become the "traps only this context knew" section; the conversation is the only place
   they live.
2. **Verify every anchor** — file paths, symbols, commands, env vars, tables, routes,
   migration heads. Read the file, grep the symbol, run `--help`. Fan out parallel
   read-only scouts when there's a lot. Three extra rules learned the hard way:
   - **Memory and docs are unverified claims too.** A persistent-memory note once cited a
     doc that didn't exist; a project's CLAUDE.md itself once had a wrong migration head.
     Re-check against `git log` / the filesystem, and if an injected doc is wrong, say so
     in the brief so the executor doesn't "correct" reality back to the doc.
   - **Your own earlier artifacts count.** An audit written earlier in the session once
     contained two "duplicate routes" that didn't exist. Verify before citing yourself.
   - **List the discrepancies you found** ("the migration is 0019, not 0015 as CLAUDE.md
     says"; "createGuestUser doesn't exist → to be created"). It doubles as proof of
     verification and as negative anchors.
3. **Check the blast radius, not just the anchors.** A brief once cited only real files
   yet mis-scoped a shared-function bug to one surface; the user caught it ("isn't it
   more than just Slack?"). Grep for other callers of the root-cause code and write a
   **Scope** section listing affected AND explicitly unaffected surfaces — the unaffected
   list is what stops the executor from patching the wrong layer.
4. **For big architectural handoffs, validate the plan BEFORE freezing it.** A 500k-char
   handoff was once written first and adversarially reviewed after — the panel found real
   flaws that had to be patched back in. Run the adversarial pass (or the user will ask
   "are you sure it's perfect?"), and embed the verdict + conditions in the brief. And
   check the machinery's output: a workflow once emitted a NO-GO with an empty validation
   section that was nearly trusted.
5. **Optionally, prove the brief.** The strongest validation observed: build the smallest
   riskiest slice *using only what the brief says* before handing it off ("a plan that
   produces code that compiles on the first try is an executable plan").

## Pick the genre (they have different shapes)

- **Build brief** (default): prescriptive ordered phases, each an independent PR with
  acceptance criteria. The canonical structure below.
- **Problem-statement brief**: the user says "don't say how, just what's happening". Ship
  symptoms, evidence, verified mechanism, scope, "fixed when…" criteria, guardrails — and
  leave the *how* to the executor. Label every diagnostic claim **PROVEN vs SUSPECTED**,
  and always include an ordered fallback ladder whose last rung is the thing proven to
  work today (a brief's #1 hypothesis has been wrong twice; the "last-resort net" was
  what shipped).
- **Mandate / excellence brief**: open-ended improvement work. Open with a role and a bar
  ("You don't ship features: you ship measured improvements"), give a menu that is
  explicitly non-binding with a cap ("pick 2-3 workstreams max"), require pre-registered
  falsifiers with kill thresholds, and ask for the "killed ideas" list as a deliverable.
  When the user says "spice it up, give it a role, tell it to be creative", the persona
  framing IS part of the spec — don't sand it off.
- **Recovery / resume handoff**: a session stops mid-work (or was thrashing). Required:
  honest current state with no spin (including self-blame: "congestion I created"), what
  was tried and failed, root-cause hypothesis, exact git state (branch, committed or not,
  which worktree), the exact resume point, an ordered TODO, and the anti-pattern to avoid
  ("without multiplying restarts — the trap that broke everything"). If the situation
  changes before pickup, update the doc and announce the delta.
- **Manager / hierarchical brief**: the receiver generates prompts for further executors.
  Include the fill-in prompt template it will instantiate per sprint, per-sprint
  acceptance criteria, and the role framing for the downstream agents.

## Canonical structure (the shape that ships)

Write in the user's language, imperative voice. Adapt — not every section always applies.

```
# Brief — <verb phrase: the outcome, not the topic>

> Self-contained brief for a fresh agent; no dependency on any past conversation.
> All anchors verified against <branch> as of <date>, tip `<short-sha>`.
> If the terrain contradicts this brief, THE TERRAIN WINS: verify, adapt, note the
> divergence in the PR.

## Prerequisites & reserved decisions (read before anything)
- Inputs only the human can provide: credentials, OAuth apps, DNS, paid-key top-ups,
  price IDs, human-in-the-loop inputs. Say which are blocking (ask early) vs not ("list
  them at the top of the PR, don't block on them" — build honest degradation instead of
  stalling).
- Decisions the executor must NOT make alone (naming, pricing, product arbitrations,
  destructive cuts): enumerate them; the executor escalates, never guesses.

## 0. Goal & context (read first)
- **THE GOAL.** 2-4 sentences ending in a measurable success statement.
- Actual state as of <date> (verified, not estimated) — measured counts/numbers INLINE,
  so the brief works even if a link is missed. Fresh session measurements are gold: state
  them as the baseline the executor must beat.
- Sources of truth (read before coding) — an ORDERED reading list, real paths only.
  If a referenced artifact is not versioned, inline its conclusions instead of linking.
- The guiding principle — the one framing sentence that makes the rest obvious.
- Decisions already made (do not re-debate).
- Scope — affected surfaces AND explicitly unaffected ones.

## Map of verified anchors (do not invent)
Table: anchor | file (+ function; line only with a "re-confirm before editing" clause) |
key fact. Include NEGATIVE anchors ("X doesn't exist → to create") and, for anything that
rots (migration number, branch state, counts), the RE-DERIVATION COMMAND rather than a
frozen value.

## 1..N. Ordered steps · acceptance inline in the title
- Order cheapest-learning-first; measurement/bench gates BEFORE product code.
- Each step: what to do, its verified anchors, and an OBSERVABLE acceptance criterion
  ("a link works in a private window", not "implement sharing").
- GATE steps where the human must approve before proceeding (before any destructive
  cut: factual inventory first, KEEP/FIX/CUT/BUILD verdicts, user validation gate).

## Traps only this context knew
Every gotcha this session hit, WITH the incident behind it ("always prune -f — the box
once had a full-disk incident"). The incident is what makes the rule stick.

## Guardrails (non-negotiable)
Repo invariants restated concretely for THIS task (don't assume the executor loads
them), + operational constraints when you spawn the executor yourself: isolated
worktree, re-derive scarce numbers against origin/main, CI green, PR opened NOT merged,
report back "PR number + tests + residual risks".

## Out of scope (do NOT build here)  — with reasons and pointers.

## Unverified unknowns
Anything asserted-adjacent that this session never checked, by name ("the DNS/vhost of
admin.<domain> was never verified in this session").

## Global acceptance & order
Definition of done as an end-to-end user-visible scenario; execution order; deliverable
shape (PR number + residual-risks paragraph + killed-ideas list); whether "done"
includes DEPLOY — if the user said prod, inline the exact deploy runbook, including the
calming notes ("a 502 for a few seconds after `up -d` is normal").
```

## Execution-robustness rules (where handoffs actually die)

- **Teach procedures, not numbers.** A brief that said "next migration = 0041" went
  stale in hours; the execution succeeded only because it ALSO taught the re-derivation
  command and the executor ran it first. Any scarce shared resource (migration numbers,
  ports, branch names, flag names) must be re-derived at execution time against
  `origin/main`, never trusted from the brief's snapshot.
- **Counts are snapshots.** "The brief said 721 lines, terrain said 989; 106 env vars,
  terrain found 188." Pair every inventory with "re-measure before acting".
- **Check paid/secret preconditions upfront.** An entire measurement campaign was once
  blocked because nobody checked the CI LLM-provider key balance (402, silently
  swallowed). State which key the work spends and where secrets live; balance/credential
  checks are step 0 of any brief that spends money.
- **Assume parallel sessions.** Other agents may be working in the same checkout at the
  same time. The brief must mandate isolation (worktree), re-derivation of scarce
  numbers, and an end-of-task stranded-work audit.
- **Cross-brief dependencies are explicit.** When shipping several briefs, state the
  order WITH the mechanical reason ("brief 2 promises a ready state in minutes — true
  only after brief 1"), not just "do A first".

## Recurring guardrails worth copying into repo briefs

These are incident-backed rules that apply to most repos. Copy the applicable ones into
the brief's Guardrails verbatim rather than pointing at them, and add the repo's own.

1. **Worktree protocol.** If the main checkout is SHARED (other sessions and humans
   commit on whatever branch is checked out): before anything, `git worktree list` +
   `git status --short`. All work in an isolated worktree
   (`git worktree add ../<repo>-<task> -b <branch> origin/main`), install dependencies
   inside it, one writer per worktree, never commit/switch/merge from the shared
   checkout, leave foreign uncommitted changes untouched, end with
   `git log --branches --not --remotes --oneline` to catch stranded commits.
2. **Migration protocol.** Never trust a migration number from the brief. At execution
   time fetch origin and read the migration journal on `origin/main`; number = max + 1.
   If the journal orders by timestamp, make sure a generated timestamp sorts AFTER the
   current max, or the migration may be silently skipped at boot. Never mutate an
   applied migration.
3. **Encoding bans on Windows PowerShell 5.1 (if your team uses it).** Never `Set-Content`/`Out-File`/
   `Get-Content -Raw | -replace` on UTF-8 files (BOM + mojibake corrupted a migration and
   source files). Write files via the editor tools or node; multiline commit messages via
   `git commit -F <file>` or a bash heredoc.
4. **Build hygiene.** Clear stale framework build output before a typecheck; a cached
   monorepo lint can replay stale results and some test runners do NOT typecheck, so run
   lint/typecheck per package; raise the Node heap for big lints; scope Glob/grep to
   subdirectories (root-level sweeps time out).
5. **Deploy invariants.** New flags must be added where the container actually reads its
   environment (an `.env` alone may never reach the container — silent no-op); back up
   deploy config before editing; prune old images after deploys (a disk-full incident
   once took a database down); verify new tables and policies live after the boot-time
   migration.
6. **Change contract.** Everything behind a flag stays byte-for-byte unchanged at default
   flags; every new LLM call writes a ledger/log row; note benchmark-affecting changes in
   the project's changelog.
7. **Known-stale doc warnings.** Tell the executor what the injected docs currently get
   wrong (counts drift; which environment is current) so it trusts the re-verify
   one-liners, not printed numbers.
8. **Skills over inline doctrine.** Point the executor at the repo's relevant skills or
   docs as sources of truth instead of restating pages of doctrine — restate only what's
   load-bearing for this task.

## Delivery (the last 10% that decides whether it runs)

- **Save it** to the repo's brief home (for example `docs/briefs/<JOB>-BRIEF.md` or
  `-HANDOFF.md`) and say whether it's committed. If the executor may run in another
  checkout, say "commit it first". Quick one-offs can stay inline, but anything real
  gets a file.
- **Give the launch line**: the exact sentence to start the executor ("Give a fresh
  agent: 'Execute docs/X-BRIEF.md phase by phase'"), and where the executor should
  write back (a RESOLUTION.md next to the brief works well).
- **Brief the user too.** A technically excellent brief once never got executed because
  the user couldn't tell what he was handing off. The delivery message is a compact
  "what it contains" digest (decisions made, phases, gates, reserved decisions) + the
  2-3 questions the user will wonder about, answered proactively ("real or synthetic
  data?"). Offer an HTML/browser rendering for long ones — it lands well.
- **Name the go/no-go gates the user must keep for themselves** ("keep control of THE
  S8 gate — don't let anyone bypass it").
- **Close with the fork**: "hand it over as is, or I run step 1 myself" — with a
  recommendation and its reason. Suggest a small first step that makes starting cheap
  (unexecuted briefs die of a too-big first bite).
- **The brief is a living document until pickup.** If facts change or a late direction
  arrives before the executor starts, amend the file and announce the delta.

## Principles

- **State the goal and the constraints; trust the executor with the how.** Explain the
  reasoning behind each constraint so the executor can generalize when it hits something
  you didn't foresee. Fix the CLASS of problem, not the instance from the screenshot.
- **Acceptance criteria are the contract** — observable, per step and global.
- **Translate adjectives into surfaces.** "Smart minimal beautiful clear efficient" must
  leave your desk as named, checkable deliverables — never pass vibes through.
- **Quote the user verbatim to bound interpretation** ("it's an admin dashboard for the
  user, not for us") and warn against over-interpretation of labels.
- **Falsifiable when it's research/validation**: cheapest-kill-test first, quantified
  thresholds, cheap→expensive ordering.
- **Right altitude**: a competent stranger starts in five minutes; cut what isn't
  pulling weight. Menu briefs get an explicit cap ("2-3 workstreams max").
