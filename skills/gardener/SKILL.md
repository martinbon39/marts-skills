---
name: gardener
description: Make fixes compound. Two procedures — (1) the CORRECTION LADDER, run whenever an agent made a mistake or the user corrected one: fix the instance, then encode it as high as possible (impossible by design > check that fails > written rule); (2) the GARDENER PASS, run periodically or on request ("clean up", "find workarounds"): find workarounds, duplicated abstractions and defensive fallbacks, report or delete them, add the check that stops them coming back. Also ships a zero-dependency checks engine (forbidden patterns, comments on changed lines, import boundaries). Use on "you made this mistake again", "I already told you", "why does it keep doing that", a recurring review finding, or when adding guardrails to a repo.
---

# gardener — a mistake fixed once stays fixed

Agents copy what they see. A workaround left in the code is a pattern the next agent will reproduce, and a sentence in AGENTS.md is a rule the next agent may skip. So the end state of every recurring mistake is a check that fails, not a paragraph.

## 1 · Correction ladder (per mistake)

Fix the instance first. Then climb, and stop at the highest rung that works:

| Rung | What | Examples |
|---|---|---|
| a · impossible | change the design so the wrong thing cannot be written | one exported function and the raw API made private; a type that only the right constructor returns; a module that owns the file/env/process access |
| b · fails a check | a lint rule, a test, or a `.claude/checks` rule, wired into the repo's verification (fast level) | `no-restricted-syntax`, a ruff rule, a `forbidden.ini` pattern, a boundaries layer, a regression test |
| c · written rule | AGENTS.md "One way" line or a skill step | only when no check can express it (judgment, naming, product taste) |
| d · human note | style guide | last |

Seen twice → it must end at (a) or (b). If you stop at (c), say why no check can express it. Every check you add is born green: fix the existing instances, or record them as a ratchet (`max = N`) and say so in the log entry.

Where the check goes, per stack (use what the repo already runs before adding a tool; adding a dependency needs the user's OK):

| Stack | Forbid a pattern | Forbid an import | Notes |
|---|---|---|---|
| TS/JS with eslint | `no-restricted-syntax` (AST selector + message), `no-restricted-imports` / `no-restricted-globals` | `no-restricted-imports` with `patterns`, or `eslint-plugin-boundaries` | custom rule in `eslint-rules/` only when a selector can't say it |
| TS/JS without eslint | `.claude/checks/forbidden.ini` | `.claude/checks/boundaries.json` (zero-dep) | or `dependency-cruiser` if it's already there |
| Python | ruff (`banned-api` via `flake8-tidy-imports`, `TID251`) or semgrep rule in `.semgrep/` | `import-linter` contracts (`layers`, `forbidden`) | |
| Rust | clippy `disallowed-methods` / `disallowed-types` / `disallowed-macros` in `clippy.toml` (+ `cargo clippy -- -D warnings` in verify) | crate/module visibility (`pub(crate)`), or a workspace crate that doesn't depend on the other | rung (a) is often just visibility |
| Anything else (C++, shell, mixed) | `.claude/checks/forbidden.ini` | `forbidden.ini` pattern scoped to the importing paths (e.g. `pattern = ^#include "net/` · `paths = src/ui/`) | the universal fallback |

`forbidden.ini` format (engine: `.claude/checks/check.sh`, see "Install in a repo"):
```ini
[one-config]
pattern = process\.env
paths = src/ :!src/config.ts
why = read settings through config.ts (config.get) — the one way
max = 0
```
`pattern` is an extended regex (`git grep -E`), `paths` are git pathspecs (`:!` = exception), `max` is an optional ratchet for debt that exists today (the count may fall, never rise; the check tells you when to lower it). No inline comments.

## 2 · One way (per repo)

Each repo's AGENTS.md (or CLAUDE.md) carries a short **One way** section: for each recurring concern (config/env, filesystem state, processes, HTTP clients, time zones, logging, model calls, UI primitives), the single allowed path and what is forbidden, each line naming the check that enforces it:

```md
## One way
- Config: `config.ts` only — no `process.env` elsewhere (check: forbidden.ini `one-config`, ratchet 48→0).
- Dates: `localDay()` — never `toISOString().slice(0,10)` (check: `local-day`).
```
If the one way doesn't fit a new case, change the one way (and its check) in the same diff; never add a second way beside it.

## 3 · Comments
Rule: new code carries no comments except a short WHY the code cannot say (external constraint, measured limit). Never a comment justifying a hack, a fallback or "for now": fix the code or add the check. A linter/typechecker suppression needs a reason on its line.

Enforcement, on changed lines only: `check.sh comments [BASE]` fails on added comments with workaround vocabulary (hack, workaround, for now, temporary fix, kludge, quick fix…) and on added suppressions; a targeted `@ts-expect-error` / `eslint-disable <rule>` / `noqa: CODE` / `type: ignore[code]` passes only with a reason on the line (`// @ts-expect-error -- vendor sdk is untyped`); `@ts-ignore` / `@ts-nocheck` never. BASE defaults to the merge-base with the upstream branch (so committed-but-unpushed work is checked), else HEAD. Known blind spots: Python docstrings, block-comment middle lines without `*`, comment syntax inside strings — a reviewer catches those.

## 4 · Boundaries
Declare layers when the repo is big enough: roughly ≥ 30 source modules, or ≥ 2 apps/packages sharing a repo, or a gardener pass found a cross-layer import. Below that, one or two targeted rules ("nothing imports the entrypoints") beat a layer map. TS/JS: `.claude/checks/boundaries.json` (every scanned file belongs to one layer; a layer imports itself and what it lists; first matching layer wins). Python: import-linter. An illegal import is fixed by moving code, never by widening the map.

`boundaries.json` shape:
```json
{ "scan": ["src/"], "aliases": { "@/": "src/" },
  "layers": { "lib": { "paths": ["src/lib/"] }, "app": { "paths": ["src/app/"], "may_import": ["lib"] } } }
```

## 5 · Gardener pass (periodic, or on request)
1. Read AGENTS.md One way, `.claude/checks/*`, the last log entries. Run `check.sh all`.
2. Sweep (delegate the reading to cheap parallel sub-agents, one per area; judgment stays with you): workarounds (sleeps standing in for events, retries masking a bug, comments explaining a hack), duplicated abstractions (two helpers for one concern — grep the concept, not the name), defensive fallbacks (`catch {}`, `?? default` chains hiding missing config, two paths for one thing). Each finding: `file:line` · what · severity · the single path it should go through · verified by reading the code.
3. For each concern with a canonical path: add or tighten its `forbidden.ini` rule (ratchet if needed) and its One way line.
4. Deletions: small and obvious ones (dead code, a duplicate helper with one caller) go in, with the verification green. Anything that changes behavior or spans modules is a finding for the user, not a refactor.
5. Report: findings table · rules added (with current counts) · what was deleted · what needs a decision. Append to the repo's log (see the `state-keeping` skill).

## Install in a repo
The engine lives next to this skill. Copy it, then write the rules:
```bash
mkdir -p .claude/checks
cp ~/.claude/skills/gardener/checks/{check.sh,boundaries.mjs} .claude/checks/
```
Write the repo's `.claude/checks/forbidden.ini` (and `boundaries.json` if warranted), run `bash .claude/checks/check.sh all` from the fast level of the repo's verification, and add the One way section to AGENTS.md. Usage: `check.sh [patterns|comments|boundaries|all] [BASE]`; needs bash and git (node for boundaries). Engine self-test (runs in a temp repo, exit 0 = all pass): `bash ~/.claude/skills/gardener/checks/test-checks.sh`.
