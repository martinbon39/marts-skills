<div align="center">

# Mart's skills

**16 agent skills I use every day to get more out of Claude Code (and Codex, opencode, Gemini CLI).**
Ask for the impossible, prove every step, explain anything visually, ship without breaking things.

[Install](#install) · [The skills](#the-skills) · [How a skill works](#how-a-skill-works) · [Credits](#credits)

</div>

---

## Why these

Most prompts ask for too little and check too little. These skills fix both. Some raise the bar (`delusional`,
`ambitious`), some make the agent prove its work (`verify-setup`, `ship-change`, `pr-review`), some turn work into
something a human actually reads (`visual-explainer`, `video-explainer`, `repo-recap`), and the
rest are playbooks for big jobs that need a team of sub-agents (`app-polish`, `research-sweep`, `device-bringup`).

Each one is a plain folder: a `SKILL.md` your agent reads when the task matches, plus the scripts and templates it
needs. No server, no account, nothing phones home.

## Install

**All of them, in one line** (Claude Code, into `~/.claude/skills`):

```bash
git clone https://github.com/martinbon39/marts-skills && ./marts-skills/install.sh
```

**Only some:**

```bash
./marts-skills/install.sh delusional ambitious visual-explainer
```

**Also for Codex / opencode** (`~/.agents/skills`): add `--agents`. The installer backs up any skill of the same name it would replace.

**With the [`skills` CLI](https://github.com/vercel-labs/skills):**

```bash
npx skills add martinbon39/marts-skills -g -a claude-code
```

Then restart your agent session. Skills load on their own when your request matches their description, or call one
by name: `/delusional make the test suite 10x faster`.

> Scripts are referenced as `~/.claude/skills/<skill>/…`. If you install somewhere else, the agent uses the skill's
> base directory instead; nothing else changes.

## The skills

### Aim higher

| Skill | What it does |
|---|---|
| [`delusional`](skills/delusional) | Rewrites your prompt into the version that sounds impossible (×100, delete half the code, kill the whole class of bug), builds a bench for the exact complaint, explores without restraint on a throwaway branch, hands over to another model when one gives up, then distills the proof into a small mergeable diff. |
| [`ambitious`](skills/ambitious) | Turns "make it the best possible" into a scoreboard of hard, checkable criteria and raises the bar round after round until an outside check says stop. Built to run under `/goal`. |

### Explain and present

| Skill | What it does |
|---|---|
| [`visual-explainer`](skills/visual-explainer) | Turns any topic into a polished, dark, self-contained HTML explainer: real charts with thresholds, dense tables, steppers, analogies, a glossary. |
| [`video-explainer`](skills/video-explainer) | Builds a narrated motion-design explainer as one HTML page with its own player. Captions-only works out of the box; voice-over via ElevenLabs, any TTS, or a local model. |
| [`repo-recap`](skills/repo-recap) | Turns a git history into a chart-first recap dashboard to share with the team: a global tab and one tab per contributor, every number fact-checked. |

### Ship without breaking things

| Skill | What it does |
|---|---|
| [`ship-change`](skills/ship-change) | Spec → plan → implement → independent verification → simplify → PR → log, for any nontrivial change. |
| [`verify-setup`](skills/verify-setup) | Gives a repo a way to prove a change works: a `verify.sh` CLI, a feature map, a local start, evidence files. |
| [`pr-review`](skills/pr-review) | Fresh-context review of a diff or PR: correctness first, then duplicated abstractions and defensive-fallback creep, ending in a verdict. |
| [`gardener`](skills/gardener) | Turns a recurring agent mistake into a check that fails (forbidden patterns with ratchets, workaround comments, import boundaries), then sweeps the repo for what slipped through. Zero dependencies. |
| [`state-keeping`](skills/state-keeping) | A `STATUS.md` + append-only `LOG.md` at the repo root so any agent or human can resume the work. |

### Work with a team of agents

| Skill | What it does |
|---|---|
| [`agent-handoff`](skills/agent-handoff) | Writes a self-contained brief another agent (or a person) can run end-to-end without your conversation. |
| [`research-sweep`](skills/research-sweep) | Splits a research question, fans out parallel sub-agents with exclusive briefs, and synthesizes with dated sources. |
| [`app-polish`](skills/app-polish) | Coordinator playbook that takes a whole web app to "as good as it gets": modular code, a real design system, responsive verified on real engines, first-party telemetry, independent reviews. |
| [`usage-tracker`](skills/usage-tracker) | Adds a first-party, server-stamped click tracker to a web app, plus the report of what people press and never press. |

### Deep end (experimental)

| Skill | What it does |
|---|---|
| [`device-bringup`](skills/device-bringup) | Reverse-engineers the firmware of a device **you own** and maps every subsystem toward running your own OS, with parallel workers and independent verification. |
| [`weight-surgery`](skills/weight-surgery) | Removes a behavioral defect from an open-weights model by editing its weights directly, after proving the cause. Research-grade. |

## How a skill works

```
skills/delusional/
└── SKILL.md        ← frontmatter (name + when to use it) and the procedure
skills/ambitious/
├── SKILL.md
└── scripts/bar.py  ← deterministic parts live in scripts, not in the prompt
```

The agent only reads the frontmatter until a request matches; then it loads the whole `SKILL.md` and follows it.
Skills that call each other (`delusional` uses `ambitious`'s scoreboard, `app-polish` uses `usage-tracker`) are all
in this repo, so install them together.

A few principles run through all of them:

- **Evidence over claims.** "Done" means a test, a measurement, a screenshot or a fresh reviewer said so, pasted in
  the conversation.
- **The maker never grades its own work.** Verification is done by something with no stake in it.
- **Every loop has a stop.** A cap, and a rule that stops after two rounds without measurable progress.
- **Ambition never raises permissions.** Deploys, pushes, sends and deletes still need you.

## Requirements

Most skills need nothing but the agent. Some use `git`, `python3`, `node`, Playwright, or `gh`; each `SKILL.md`
says what it needs, and anything paid (like a TTS API key) is optional.

## Contributing

Issues and PRs welcome, especially "I ran this skill and it did X instead of Y" with the transcript excerpt.

## Credits

- `delusional`: after Lauren Tan ([@poteto](https://x.com/poteto)), *"Your prompts should feel a little delusional"*, and Theo's video on it.
- `ambitious`: derived from [robonuggets/be-ambitious](https://github.com/robonuggets/be-ambitious) (MIT), after Felix Rieseberg.
- `device-bringup`: works with [Ghidra](https://ghidra-sre.org) and optionally [REA](https://github.com/morluto/rea).

Per-skill credits are at the bottom of each `SKILL.md`.

## License

[MIT](LICENSE). Derived third-party code keeps its notice in [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES).
