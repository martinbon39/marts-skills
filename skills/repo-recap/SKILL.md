---
name: repo-recap
description: Turns a git repo's history into a minimal, chart-first recap dashboard (single HTML file) with a Global tab and one tab per contributor - commits per day with milestones, who wrote what including inherited code, hours and weekdays, records, code areas, AI co-signing, a blooper reel - rendered from scripts. Use when the user asks for repo stats, a review, a recap, a "wrapped", a retrospective or "what happened" on a project, or shares an earlier stats page and wants it redone, per-person or made fun.
---

# repo-recap

A recap is a story told with numbers that survive a check. Fun is welcome; invented facts are not.
The page is shared with the team: it talks to them, not to the person who asked (no "what I corrected", no local paths).

## 1. Locate and pin the data

- Find the repo (a local path; for a GitHub slug, match it against `git remote get-url origin` in your local clones; many clones/worktrees share a remote, pick the main one). Read-only: no checkout, no reset. Say which ref you used.
- If the user shared an earlier stats page (a URL: fetch it), check its claims against the repo and tell the user in chat what was wrong. Do not put that fact-check on the shared page unless asked.
- Decide identity aliases (same person under several names/emails): `git shortlog -sne <ref>`. Bot identities (`Claude`, build agents, CI) go under one alias passed to `--exclude`: no Bots tab, bots out of the totals. An agent session run by a person (e.g. "Dana (overnight agent)") stays with that person.

## 2. Stats: run the script, don't re-derive

```bash
python3 ~/.claude/skills/repo-recap/scripts/repo_stats.py <repo> --ref origin/main --tz <IANA zone, e.g. Europe/Paris> --blame \
  --alias "Alice=ali,alice@" --alias "Bob=bob" --alias "Bots=claude,build agent" --exclude Bots \
  [--inherited <copy-commit-hash>] > stats.json
```

About 2 s for 1 000 commits. The JSON contains:
- totals, PRs merged and active days;
- per person: commits, lines, code lines, streak, night commits, AI co-signed and bookkeeping-only commits;
- `per_person` records: latest and earliest commit, busiest day, biggest commit, favorite hour and day, code areas, top words, first and last commit;
- daily, hourly and weekday counts per person, plus lines still alive per person (`(inherited)` apart).

Traps it exists to catch (each one bit a real recap):
- **Mixed time zones**: server commits are recorded in UTC, local ones in +02:00. Always `--tz <your zone>`; quote times with `TZ=<your zone> git log --date=format-local:'%d/%m %H:%M'`.
- **Inherited code**: a first commit copying another project inflates lines and blame. Check the biggest commit; if it's a copy, pass `--inherited <hash>`. Its *code* lines (by extension) are what to subtract, not its total lines.
- **Data files**: JSON seeds dwarf code. Use the code-line fields.
- **Subject keyword counts are fuzzy**: bookkeeping is counted by changed files, not by subject.

## 3. The story: delegate the reading

Commit subjects are tens of thousands of tokens. Spawn one sub-agent (in Claude Code, the Agent tool with a mid-tier model; otherwise a separate session) with a self-contained brief:
- give it: repo + ref, read-only, contributors and aliases, times in your zone via format-local;
- ask for: 6-9 milestones with date and hash, 10 funny or telling messages verbatim with hash and author, each person's specialty, dramas (migrations, incidents);
- tell it NOT to compute stats.

Re-check every date or time you keep.

## 4. Build the page: render, don't hand-write

Minimal dashboard, charts first, text only as captions. A prose-heavy version was tried and rejected: people prefer graphs.

```bash
cp ~/.claude/skills/repo-recap/assets/example-extras.json extras.json   # then edit
python3 ~/.claude/skills/repo-recap/scripts/render_recap.py stats.json extras.json recap.html
```

`assets/template.html` renders everything from the data. It has a **Global** tab plus **one tab per person** (`#name`):
- **Global**: KPI row, then commits per day stacked by person with numbered milestones. Then "who did what" as 100 % bars (commits, code added, code alive, with inherited code in gray). Then hour and weekday charts, work style (AI co-signed, bookkeeping-only, night), records and blooper reel.
- **Person**: a one-line note and KPIs. Then records, with the commit subject on hover:
  - latest and earliest commit, busiest day, biggest commit, longest streak;
  - favorite hour and day, night and weekend share;
  - median churn and average message length.

  After that: commits per day over their own span, hours, weekdays, code areas, top words, their quotes, and first and last commit.

People get dataviz palette slots in fixed order of commit count. These are validated all-pairs for 3 people; past 3, run the dataviz validator. Dark mode, hover and phone width are built in.

Your judgment goes only into `extras.json`:
- milestones, one short phrase each;
- 3-5 verbatim quotes per person, and 5 for the global blooper reel. Pick ones without em dashes and check the author with `git log -1 --format=%an <hash>`;
- a one-line note per person;
- 2-3 extra records.

Leave `factcheck` empty unless asked. Em dashes in auto-picked subjects are neutralized on display (em dashes read as AI-written).

`assets/example-extras.json` is a fictional example of the file (two contributors, four milestones).

## 5. Verify, then share

- The output is one self-contained HTML file: open it in a browser or host it anywhere static. Screenshot each tab at 1100 px and at 390 px and check that every chart has bars and that labels don't collide.
- The maker is not the checker: if extras contain claims beyond the script output (milestone dates, quotes, records), a fresh sub-agent verifies them with git and reports only the wrong ones.
- Give the user the file (or its URL), plus 2-3 headline findings in a few lines.
