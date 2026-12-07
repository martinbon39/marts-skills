---
name: state-keeping
description: The shared-state convention that makes work resumable and auditable across sessions and agents — STATUS.md (current state, short) + LOG.md (append-only journal) at the repo root, with bundled templates. Use when starting work in a repo (read them first), when finishing a unit of work (append LOG, refresh STATUS), when bootstrapping a project with this convention, or whenever "where were we?" gets asked.
---

# state-keeping — STATUS.md + LOG.md

Why: multi-step agent work needs state that every step reads and writes. Without it there is no resume, no audit, no compounding — each session re-derives the world. The minimum viable version is two markdown files; do not build more until these are used daily.

## Files (repo root)
- `STATUS.md` — **current state only**, ≤ 40 lines: Now / Next (ordered, each with its definition of done) / Don't / How to verify / last-updated. Overwritten freely. If it's stale, fixing it is the first task.
- `LOG.md` — **append-only**, newest on top, one entry per unit of work (PR, campaign phase, loop run, decision, revert). Never edit past entries; correct with a new entry. Entry = date · who · type · title, then What / Why / Verified / Result (3–8 lines).

Templates ship with this skill: `templates/STATUS.md`, `templates/LOG.md` (i.e. `~/.claude/skills/state-keeping/templates/`).

## Protocol
1. **Session start**: read STATUS.md, skim the top 5 LOG.md entries. If STATUS contradicts the code/git, update STATUS before doing anything else and log the correction.
2. **During**: nothing — don't journal every step; that's the transcript's job.
3. **Unit of work done** (PR opened, phase gated, loop run finished, decision made): append a LOG entry with the *verification outcome* (RAN/PASSED/CORRECT or "not verified — why") and the *result* (kept / discarded / partial + link). Then refresh STATUS (Now/Next). If you use a stop hook, a good one reminds once per session when code changed and LOG.md did not.
4. **Loops / autonomous runs**: every run appends exactly one entry, including discarded runs (`Result: discarded · <why>`). The discard rate and cost per kept result are read from LOG.md — that is how a loop earns or loses its right to keep running.
5. **Handoff**: STATUS.md + the last LOG entries ARE the handoff.

## Where existing repos already have something
Reuse, don't duplicate: if the repo has a per-product `log.md` or a domain changelog (e.g. a benchmark CHANGELOG), the root LOG.md entry links to it rather than repeating. Root = the one place a newcomer reads first.

## Install (new project)
```bash
cp ~/.claude/skills/state-keeping/templates/{STATUS.md,LOG.md} .
```
Fill STATUS.md from the actual state (git log, open PRs, CI), write the first LOG entry ("state-keeping installed"), commit.
