---
name: app-polish
description: Takes a whole web app (any stack) to "as good as it gets" in one coordinated push — code split into small readable modules with one place per concern, a real design system (one token file, primitives, docs), responsive verified on real engines (Chromium, Firefox, WebKit iPhone/iPad, Android, keyboard, zoom, big text), first-party telemetry of everything software AND agentic (HTTP, sockets, every model call with tokens/cost/tool calls/runaway loops, clicks via usage-tracker), agent onboarding docs (CLAUDE.md, ARCHITECTURE.md), independent reviews, verify, deploy. Use when the user says "make the app perfect", "make the code maintainable / readable / scalable", "build a design system", "responsive on every device", "track everything / maximum data / telemetry", "polish", "full refactor", or launches a long /goal of that kind. It is a coordinator playbook that spawns parallel workers; not for a single small fix.
---

# app-polish

Distilled from a real run: 10 workers, ~70 commits, an app entry file 488→75 lines, a 772-line component down to 320,
358 layout problems → 0 on 9 viewports, then 62 e2e tests on 7 browser projects, telemetry live in prod. What follows is
what worked, in the order that avoided collisions, and the traps that cost time.

You are the **coordinator**: you plan, brief, route findings, verify and deploy. Workers read and write code.

**Spawning workers.** Use your harness's sub-agent mechanism (in Claude Code: the Agent tool, one call per worker, in
parallel for independent workers), or separate sessions each in its own git worktree (`git worktree add ../<app>-<name>`)
when workers are long-running and must not share a checkout. Each worker gets a self-contained brief: it only knows
what the brief says. Workers report by writing a file in a reports folder outside the repo; you read those, not their
transcripts.

## 0. Before anything — define a done that a machine can check

An absolute goal ("100% readable", "perfect on any device") can never be proven and a Stop-hook judge will block
forever. Turn it into checks up front, write them in STATUS.md, and say which parts only a human can do:

| Goal words | Machine check |
|---|---|
| maintainable / readable | `check` = typecheck + lint `--max-warnings 0` (no `any`) + unit + knip **0**; no file > 300 lines except listed, justified ones; header line on every file; `CLAUDE.md` + `docs/ARCHITECTURE.md` whose every cited path exists |
| reuse | the reviewer's duplicate list is empty; one config module (no env reads elsewhere); one helper per concern |
| design system | 0 colour literals and 0 px font sizes outside the tokens file (inventory.sh); `docs/DESIGN-SYSTEM.md` |
| responsive everywhere | layout walk green on the 9 viewports + WebKit iPhone 13/SE, iPad, Pixel 7, Firefox; keyboard/touch/zoom/font specs green |
| track everything | telemetry report shows rows for HTTP, ws, agent runs+tools+cost, loop flags, presses/seen, vitals after a REAL run |
| (human only) | real iPhone: native keyboard bar, address bar, bounce; taste decisions → a 5-minute checklist sent to the owner |

Then run `bash ~/.claude/skills/app-polish/scripts/inventory.sh` at the repo root and keep its output as "before".
`git pull --rebase`, read STATUS.md/LOG.md if they exist, check free memory and load.

## 1. Phase 1 — three workers in parallel, split by FILE OWNERSHIP

Never split one file between workers. Spawn each worker with a brief made of `templates/briefs/<name>.md` +
`templates/briefs/common.md`, placeholders filled (`<COORDINATOR>` = your session name, `<REPORTS>` = a folder outside
the repo, e.g. `../<app>-reports`, `<app>` for the e2e lock). Use your strongest model for these workers.

| Worker | Owns | Brief |
|---|---|---|
| telemetry | server + protocol, new web `lib/telemetry*.ts` | telemetry.md (invokes the `usage-tracker` skill) |
| design | stylesheets, `components/ui/`, components' JSX layout | design.md (uses `templates/layout-audit.ts`) |
| clarity | tooling, shared packages, web `lib/`, evals, docs | clarity.md (phase 1 only; writes the phase-2 split plan) |

Wait with ONE background until-loop on the report files (`until [ -f a.md ] || [ -f b.md ]; do sleep 30; done`), never
poll with turns. Peek at a worker's progress without interrupting it; message it only for what only it can answer.
Route cross-findings yourself (telemetry finds a budget bug → give it to whoever owns that file next).

## 2. Phase 2 — serialize the big refactors

When telemetry's report lands, the server is free → clarity executes its server plan. When design's report lands, the
components are free → clarity executes the component plan, then the pure reducer for UI state. One commit per module,
full check + e2e after each. Close finished workers (end the session / remove its worktree) instead of leaving them idle.

## 3. Independent reviews — maker ≠ checker

As soon as an area stops moving, a fresh-context reviewer (a read-only sub-agent on your strongest model) with
`templates/briefs/review.md` on `git diff <start> HEAD -- <area>`. Expect real defects — in the original run the server
review found 5 (one let any user black out telemetry). Spawn a fix worker with the findings verbatim, one failing test
per finding first. Small findings (< 20 lines) you may fix yourself, then re-run check + e2e.

## 4. Phase 3 — real engines, keyboard, settings

`templates/briefs/devices.md`. Chromium-only green is NOT responsive: WebKit found a 4 GB blur layer that froze the
whole machine, an input under the iPhone SE keyboard, a canvas crushed to 61 px, px fonts deaf to browser settings.

## 5. Verify, deploy, read

1. A verifier (read-only sub-agent that did not write the code): check, build, full e2e (all projects, under the lock),
   security/eval probes if the project has them, docs paths exist, telemetry report non-empty on the e2e DB. Paste outputs.
2. Back up the data dir (DB + any per-user files) with a dated name, deploy with the project's release script, read the
   service log (migrations, "listening"), hit the health route, run the telemetry report against prod.
3. STATUS.md (architecture, how to verify, what's left for the owner) + LOG.md entry; commit, push.
4. Human-only checks → send the owner a numbered 5-minute checklist. Then STOP: two rounds without measurable
   progress = stop and escalate, don't loop on an unprovable wording.

## Traps (each one cost real time)

- **Shared checkout**: workers must never checkout/switch/`add -A`/`npm ci`; pull --rebase before each commit. One e2e
  at a time via `flock`; separate ports and results dirs (`E2E_PORT`, `E2E_OUT`).
- **Migrations**: append at the END of the list, never insert (an insertion in the middle once shifted indexes and
  prod didn't boot). Destructive drops only as the last migration, after grep proves nothing reads them, with a test that
  migrates a DB created at the previous index.
- **Release scripts lie quietly**: a "stale CSS" guard grepping the last rule of `globals.css` passed vacuously once the
  file became a list of `@import`s; a grep with no match under `set -o pipefail` aborts the script; a build worktree may
  belong to ANOTHER clone whose `origin/main` is stale (fetch inside the worktree's own repo). Always check the deployed
  commit hash in the release output.
- **Telemetry**: NUL in jsonb loses the whole batch; Fastify `onClose` runs last-registered-first; erasure vs buffered
  flush race; browser error floods vs keepalive's 64 KB; one cost baseline shared with budget code (verify on the real
  SDK that resumed sessions keep their running totals — it was assumed, then checked for < $0.001).
- **"Pure move" regressions** hide in hook order, env read timing, rate-limiter overflow policy (refuse-all above N keys
  = global lockout) and labels that leak user content into click tracking (an `aria-label` holding a question).
- **Language switches** (app goes single-language): prompts, tool descriptions, seed data, fixtures, docs pasted into
  prompts, stored generated code (rewrite with a real parser — acorn — and keep a shim for anything unsafe), data file
  names (idempotent startup migration, dry-run on a COPY of the real data). Guard with a test that scans literals.
- **Prompt changes** need a before/after eval from two clean copies of the SAME HEAD that differ only in prompt files.
- **Vendored code** (copied from a skill) stays as is, with a README saying where from and how to update.
- **Resources**: run dev servers and e2e under a memory limit, use a production build for screenshots, kill servers at
  the end; WebKit memory can explode — watch `ps`.

## Files

- `scripts/inventory.sh` — before/after numbers (largest files, headers, env reads, escape hatches, colour/px literals,
  inline styles, 100vh, tooling, onboarding docs, knip). `VERBOSE=1` lists files without a header.
- `scripts/playwright-browser-deps.sh` — WebKit/Firefox system libraries without sudo (unpacked .debs; Debian/Ubuntu).
  Run from the project root; `PW_DEPS_DIR` overrides the install location.
- `templates/layout-audit.ts` — the generic Playwright audit + `VIEWPORTS` matrix + `withKeyboard`.
- `templates/briefs/*.md` — common rules and one brief per worker, plus the reviewer brief.
