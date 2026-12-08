<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/header-dark.svg">
    <img alt="Mart's skills: agent skills that make Claude Code aim higher and prove its work." src=".github/header-light.svg" width="440">
  </picture>
</p>

Agent skills that make Claude Code aim higher and prove its work. Sixteen of them, used every day with Claude Code, Codex, opencode and Gemini CLI. Each is a plain folder, a `SKILL.md` plus the scripts it needs. No server, no account, nothing phones home.

## Install

```bash
git clone https://github.com/martinbon39/marts-skills && ./marts-skills/install.sh
```

Restart your agent. Skills load when a request matches, or by name:

```
/delusional make the test suite 10x faster
```

<details>
<summary>More ways to install</summary>

<br>

Only some skills:

```bash
./marts-skills/install.sh delusional ambitious visual-explainer
```

Also for Codex and opencode (`~/.agents/skills`), add `--agents`. Any skill of the same name is backed up first.

With the [`skills` CLI](https://github.com/vercel-labs/skills):

```bash
npx skills add martinbon39/marts-skills -g -a claude-code
```

Scripts are referenced as `~/.claude/skills/<skill>/…`. Installed elsewhere, the agent uses the skill's own folder instead.

</details>

## Skills

#### Aim higher

- [**delusional**](skills/delusional)&ensp;Rewrites your prompt into the version that sounds impossible, measures it, explores freely, then distills a small mergeable diff.
- [**ambitious**](skills/ambitious)&ensp;Turns "make it the best possible" into a scoreboard of hard criteria and raises the bar until an outside check says stop.

#### Explain

- [**visual-explainer**](skills/visual-explainer)&ensp;Any topic as a polished, self-contained HTML page: real charts, dense tables, steppers, a glossary.
- [**video-explainer**](skills/video-explainer)&ensp;A narrated motion-design explainer in one HTML page. Captions work out of the box; voice is optional.
- [**repo-recap**](skills/repo-recap)&ensp;A git history as a chart-first dashboard, one tab per contributor, every number fact-checked.

#### Ship without breaking things

- [**ship-change**](skills/ship-change)&ensp;Spec, plan, implement, independent verification, simplify, PR, log.
- [**verify-setup**](skills/verify-setup)&ensp;Gives a repo a way to prove a change works: a `verify.sh`, a feature map, evidence files.
- [**pr-review**](skills/pr-review)&ensp;A fresh-context review of a diff: correctness first, then duplicated abstractions and fallback creep.
- [**gardener**](skills/gardener)&ensp;Turns a recurring agent mistake into a check that fails, then sweeps for what slipped through.
- [**state-keeping**](skills/state-keeping)&ensp;A `STATUS.md` and an append-only `LOG.md` so anyone can resume the work.

#### Work with a team of agents

- [**agent-handoff**](skills/agent-handoff)&ensp;A self-contained brief another agent, or a person, can run without your conversation.
- [**research-sweep**](skills/research-sweep)&ensp;Splits a question across parallel readers and synthesizes with dated sources.
- [**app-polish**](skills/app-polish)&ensp;Takes a whole web app to "as good as it gets": modular code, a design system, responsive on real engines.
- [**usage-tracker**](skills/usage-tracker)&ensp;A first-party click tracker, plus the report of what people press and never press.

#### Deep end <sub>experimental</sub>

- [**device-bringup**](skills/device-bringup)&ensp;Maps the firmware of a device **you own**, subsystem by subsystem, toward running your own OS.
- [**weight-surgery**](skills/weight-surgery)&ensp;Removes a proven behavioral defect from an open-weights model by editing its weights. Research-grade.

## Principles

**Evidence over claims.** Done means a test, a measurement or a screenshot says so.<br>
**The maker never grades its own work.** Something with no stake in it verifies.<br>
**Every loop has a stop.** A cap, and a halt after two rounds without progress.<br>
**Ambition never raises permissions.** Deploys, pushes, sends and deletes still need you.

Skills that call each other (`delusional` uses `ambitious`, `app-polish` uses `usage-tracker`) all live here, so install them together. Most need nothing but the agent; some use `git`, `python3`, `node`, Playwright or `gh`, and each `SKILL.md` says which.

## Credits

`delusional` after Lauren Tan ([@poteto](https://x.com/poteto)), *"Your prompts should feel a little delusional"*, and Theo's video on it.<br>
`ambitious` derived from [robonuggets/be-ambitious](https://github.com/robonuggets/be-ambitious) (MIT), after Felix Rieseberg.<br>
`device-bringup` works with [Ghidra](https://ghidra-sre.org) and optionally [REA](https://github.com/morluto/rea).<br>
Per-skill credits are at the bottom of each `SKILL.md`.

Issues and PRs welcome, especially "I ran this skill and it did X instead of Y".

<sub>[MIT](LICENSE) · third-party notices in [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES)</sub>
