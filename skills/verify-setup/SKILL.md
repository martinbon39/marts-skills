---
name: verify-setup
description: Set up a project so an agent can PROVE a change works before shipping — installs a project-level /verify skill (the checks, in order, with commands and evidence rules), its versioned verification CLI (verify.sh: run levels, launch, drive, collect evidence), a FEATURE-MAP.md (features → surface → code → how to reach), a one-command local start, and a gitignored evidence dir. Use when a repo has no `.claude/skills/verify/`, when "how do I verify this here?" gets asked twice, or when bootstrapping a new project for agent work. Check before you create; adapt, never clobber.
---

# verify-setup — give the repo a way to prove things

Goal: after this skill, a fresh-context verifier sub-agent and any human can run ONE procedure — `.claude/skills/verify/verify.sh` — and get RAN / PASSED / CORRECT for a change. Without this, every other quality gate (ship-change, loops) is blind.

## Step 0 — inventory (never skip)
Look before writing: `.claude/skills/verify*`, `Makefile`, `package.json` scripts (root and workspaces), `docker-compose*.yml`, `.github/workflows/*`, existing test dirs, existing "how to test" docs (CLAUDE.md, README, skills). Reuse names and commands that already exist. If a verify skill exists, STOP and improve it instead.

## Step 1 — facts about this repo (read, don't guess)
- App type(s): web / API / CLI / library / worker. Monorepo? which workspace is "the app"?
- Start locally: the exact command(s) and required env (which variables, where the example file lives).
- Check layers available: lint, typecheck, unit, integration, isolation/security suites, e2e/browser, evals/bench, build, docker smoke. For each: command, runtime, needs (Docker? DB? secrets? network?), what it proves.
- CI: which of those gate merge. A local /verify should reproduce the merge gates first.
- Topology flags / modes that must ALL stay green (e.g. single-node and clustered deployments).

## Step 2 — write the project verify skill
Create `.claude/skills/verify/SKILL.md` (frontmatter `name: verify`, description says "run the checks that prove a change works here"). Structure:
1. **Levels** — L0 fast (lint+typecheck + `bash .claude/checks/check.sh all` — the repo's one-way patterns, comments on changed lines, import boundaries; see the `gardener` skill — < 2 min), L1 tests (unit/integration), L2 gates (what CI enforces: isolation suites, all topologies, build/docker smoke), L3 behavior (start the app, exercise the changed surface — curl / CLI / browser driver — and capture evidence), L4 evals (bench/golden sets, cost noted; only when the change touches quality paths).
2. **Per check**: exact command · needs · what it proves · what "green" looks like. Mark NOT-RUNNABLE-HERE checks explicitly (needs prod, secrets) so they are reported as NOT RUN, never as passed.
3. **Evidence**: everything lands in `.verify/<date>-<slug>/` (gitignored): command logs, screenshots, curl outputs. Reports paste the relevant lines.
4. **Report shape**: verdict line (VERIFIED / FAILED / PARTIAL) → RAN → PASSED → CORRECT (behavior vs spec, duplicated abstractions, defensive-fallback creep) → NOT RUN → residual risks.
5. **Which level for which change**: a table (docs-only → L0; logic → L1+L2; UI/API surface → +L3; retrieval/LLM/quality path → +L4).

## Step 2b — the verification CLI (versioned, reused)
Copy `templates/verify.sh` (in this skill's folder, e.g. `~/.claude/skills/verify-setup/templates/verify.sh`) to `.claude/skills/verify/verify.sh` and fill it: `l0|l1|l2|all` run the levels with the real commands, `start|stop` launch the app (with a memory limit if the machine is shared) and its health check, `probe <feature>` drives one feature (curl a route, run a CLI, take a screenshot, read a trace) and writes the numbers/files to `.verify/<stamp>-<slug>/`. SKILL.md documents levels and judgment; verify.sh holds every command. The template ships red on purpose (`false` placeholders) until you replace them. Rule for agents: if you are about to write an ad-hoc script to check something, add a `probe` case to verify.sh instead and commit it with your change — the next agent inherits it.

## Step 2c — FEATURE-MAP.md
Copy `templates/FEATURE-MAP.md` to `.claude/skills/verify/FEATURE-MAP.md` and fill it from the code, not from memory: every feature, its surface (route + method, screen/state and the gesture/click that reaches it, CLI command, unit/timer), the key elements a user would see (texts, ids, error strings) and the modules behind them, how to reach it locally without prod (ideally a `verify.sh probe`), and the test that covers it ("none" is an answer). It is how an agent interprets a vague report (a screenshot + "???"): match the visible elements to a row, reproduce, fix. A diff that adds/moves/removes a feature updates its row.

## Step 3 — one-command local start
If none exists, add `scripts/dev-local.sh` (or document the existing `npm run dev:fresh`-style command) in `.claude/skills/dev-local/SKILL.md`: env prerequisites, the command, the health check (URL + expected status), how to stop. Agents must never "fight the environment" — that is what this file is for.

## Step 4 — browser driver (web apps only)
If there is a UI and no browser driver: propose Playwright (or the project's existing tool). Install only with the user's OK (dependency change). Document one smoke flow in /verify L3.

## Step 5 — wire it
- `.gitignore`: add `.verify/`.
- STATUS.md "How to verify" points at `/verify` and `verify.sh all` (see the `state-keeping` skill).
- The `.claude/checks/` engine is present and the repo's `forbidden.ini` written (`gardener` skill, even if it starts with one rule).
- LOG.md entry: "verify-setup installed — levels L0–L4 defined, NOT-RUNNABLE list: …".

## Definition of done
`verify.sh all` exits 0 on an unchanged tree, FEATURE-MAP.md lists every entry surface found in the code, and `/verify` produces a VERIFIED report with every runnable level green and every non-runnable one listed as NOT RUN. If it does not, the skill is not done.
