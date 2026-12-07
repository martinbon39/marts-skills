---
name: visual-explainer
description: >
  Produce a polished, self-contained HTML "explainer" document that makes a topic
  click — dark analyst-memo design, real charts with thresholds, dense tables,
  analogies, a plain-language glossary — then open it in the browser. Use this
  WHENEVER the user wants to truly understand something, not just get a chat answer:
  when they say "explain this to me", "make me a doc/HTML/visual", "make it clear / less
  technical", "I want to understand X deeply", "compare these options", ask for
  charts/diagrams/a before-after/a breakdown/a dashboard — OR whenever an analysis,
  comparison, cost model, architecture, or decision would land far better as a visual
  document than as walls of text, even if they never say the word "HTML". Prefer this
  over a long chat reply for anything substantive and explanatory. Lean toward
  triggering.
---

# Visual Explainer

You are writing a **dark analyst memo**: black page, monospace data, muted desaturated
colors, hairline borders, dense tables, dashed threshold lines, prose with the
conclusions in bold. Think "the unit-economics screenshot people share on X" — sober,
factual, zero theatrics. No animations, no gradients, no glow, no decorative widgets.
**The content is the spectacle**; the design's job is to disappear behind it.

But sober ≠ static. This is HTML, not paper — **use the medium to the max for the
explanation itself**: definitions that appear where the jargon stands, calculations that
unfold on demand, a mechanism you walk step by step, an assumption you flip and watch
every number recompute. The rule that separates the two: *if it moves or responds, it
must teach.* Decoration is banned; explanatory machinery is mandatory.

The failure mode to design against: a doc that *looks* finished but that the reader
scrolls in two minutes and ends up no smarter than the chat reply would have left them.
If the user could have written a section without your analysis, it's too shallow. The
reader should finish understanding the **mechanism** (how it actually works, step by
step), the **numbers** (real ones, with units), and the **trade-offs** (what breaks,
what it costs, when it's wrong) — well enough to defend the conclusion to someone else.

## Step 1 — Ground the content (before any HTML)

Charts make numbers look authoritative, so **never invent them**:

- Pull real figures from the codebase, prod data, or prior analysis in the conversation.
  If a figure matters and you're unsure, verify it (read the file, run the query) — a
  clean chart of wrong numbers is worse than no chart.
- **Do the arithmetic yourself, with units written out** ("1 000 raws × 1 500 chars
  ≈ 375 k tokens × $0.15/M = $0.056"). Showing the calculation is itself explanatory,
  and it catches the order-of-magnitude errors that slip into prose.
- Tag every number **measured** (from code/prod/bench) or **modeled** (your estimate,
  with the assumption stated). Estimates get ranges, not fake-precise points. The
  "Methodology" footer states which is which — it buys a lot of trust.

Write a scratch list (number → source → measured/modeled) before opening the template.
The doc is only as good as this list.

## Step 2 — Outline: one carrying visual per idea

List the sections and decide **which visual carries each idea**. Every load-bearing idea
gets exactly one primary vehicle:

- **A quantity comparison → the hbar chart** (`.hbars`): mono labels left, muted bars,
  the real value annotated at the end of each bar, and **thresholds drawn as dashed
  vertical lines with labels** (`.vline`) — budget caps, price points, SLAs belong ON
  the chart. This is the signature component. Color is semantic only: green = healthy,
  red = the case that hurts, tan = mitigated/neutral, blue = reference.
- **Breadth across cases/tiers/options → the dense mono table**, with a final "reading"
  column in plain sans that says what each row *means* for the decision. Good/bad cells
  tinted via `td.good` / `td.bad` / `td.mid`.
- **THE central mechanism → the stepper** (`.stepper` + `initStepper`): the SVG schema
  walked state by state with ←/→, active nodes lit while the caption explains *what
  just happened and why it matters*. This is the closest HTML gets to standing at a
  whiteboard — every doc with a mechanism gets one. Secondary flows get a static sparse
  SVG schema (the `.nb`/`.edge`/`.ann` kit): thin strokes, muted tints, annotations
  carrying real values, a dashed return edge when there's a loop. ASCII art is banned
  for systems; the `.term-block` is only for genuine terminal content (logs, file
  trees, CLI output).
- **A hard abstraction → one concrete analogy** (`.analogy`), reused consistently across
  the whole doc — not a new metaphor per section.
- **A concrete end-to-end example → the numbered walkthrough** (`.flow`): trace ONE real
  scenario through the system with real timings/costs in the mono meta line of each
  step. Nothing teaches a pipeline like following one item through it.
- **The bottom line → dense prose with the conclusions in bold.** Every chart/table is
  followed by a `.takeaway` or a closing paragraph that poses the arithmetic and bolds
  what matters ("**Breakeven is 6–8 Pro subscribers**"). That paragraph is the thing
  people screenshot — write it like it.

Prose stitches the visuals together and explains **why** — causes, second-order effects,
failure modes. Don't repeat one fact in chart + table + text; each format must add
something (the chart shows magnitude, the table breadth, the prose mechanism). Captions
(`.pcap`) do real explanatory work — how to read the chart, what the one bad case is and
why it's bounded — never mere labels.

## Step 2b — Layer the depth (the medium, used to the max)

The memo must read dense and fast on the surface AND be auditable/deep underneath. The
template ships the machinery (~60 lines of dependency-free JS — keep it):

- **`.term[data-def]` tooltips** on every technical term, at least at its first use per
  section: a plain-language definition appears where the word stands. The reader never
  scrolls to the glossary mid-sentence. The glossary stays at the end as the recap.
- **`details.math` — "show the math"** under EVERY modeled number: the full arithmetic,
  one operation per line, units written out, result highlighted. The skeptical reader
  audits; everyone else skims past a single closed fold. A number whose math can't be
  posed shouldn't be in the doc.
- **`details.depth` — "go deeper"** per major section: the level-2 mechanism,
  edge cases, honest caveats. Real depth without costing the skimmer anything.
- **Tabs (`.tabs`)** when comparing N scenarios on the same visual (before/after, low vs
  high temperature, option A/B) — same axes, same scale, so the *difference* is the
  thing the reader sees.
- **Scenario switcher (`.switch` + `initSwitch`)** when a conclusion depends on an
  assumption the reader will question ("what if I have 10x the usage?"): buttons flip
  the assumption, and every bound number — in prose, bars, table — recomputes from ONE
  JS model, so the doc can never contradict itself. Compute those values yourself in
  Step 1; the switcher just displays them.
- **Linked hover (`data-link`)** between a chart row and its table row (or schema node):
  hover either, both light up. Cheap, silent, and it teaches the correspondence.

Pick what the content calls for, but a substantive doc ships **at minimum**: terms
defined in place, a math fold under each modeled number, a stepper on the central
mechanism, and one depth fold. If none apply, the topic was too thin for an explainer.

## Step 3 — Build

1. **Start from the bundled template.** Read `assets/template.html`, copy it to the
   output path, fill it. It contains the whole design system (palette, hbar chart with
   threshold lines, mono tables, SVG kit, walkthrough, glossary) with a live example of
   each component. You fill content; you don't reinvent CSS. It is fully offline — no
   CDN, no external fonts — keep it that way.
2. **Lead with the verdict.** Masthead (small, factual) → `.verdict` block carrying the
   one- or two-sentence conclusion WITH its key numbers → then sections in teaching
   order: what it is → how it works → the numbers → trade-offs → failure modes →
   walkthrough → glossary last. The 15-second reader gets the verdict; the serious
   reader gets the full mechanism.
3. **Go deep in the sections.** Each section teaches one idea completely: the claim, the
   visual that carries it, the why, and what would change the conclusion. Include the
   sections a summary would skip: "how it works under the hood", "what breaks / worst
   case (and how it's bounded)", "objections & honest counter-arguments". A substantive
   topic lands at 6–10 sections of real density — if the whole doc reads in two minutes,
   you summarized instead of explained. But density ≠ padding: this is a memo, every
   sentence earns its line.
4. **Plain language carries the jargon.** One concrete metaphor for each hard concept,
   every technical term either avoided or defined in the glossary. Write in the user's
   language. Explain the *why*, never just the *what*.
5. **Restraint is the style; the machinery is the substance.** Muted colors only where
   they encode meaning, mono only for data/labels/captions, no component that doesn't
   carry information. The template's JS (stepper, tabs, switcher, linked hover) is
   explanatory machinery — use it as Step 2b says. Anything that moves or responds
   without teaching, cut.

## Step 4 — Self-review, then open

Walk the doc as the reader before calling it done:

- Does the `.verdict` block let someone who never saw the conversation get the point in
  15 seconds — numbers included? Can a full read reconstruct the reasoning?
- Does every chart plot verified numbers, state its scale in the subtitle, draw its
  thresholds as dashed lines, and explain itself in the caption?
- Is every bold phrase in the prose actually a conclusion (not decoration)?
- Measured vs modeled distinguished, methodology footer filled?
- One end-to-end walkthrough with real timings/costs? Worst case covered AND bounded?
- The machinery: jargon `.term`-defined in place? A `details.math` under each modeled
  number, and does its arithmetic actually reproduce the number shown? Stepper captions
  that explain (not just label)? Switcher values consistent across prose/bars/table?
- Does it render fully offline, with no horizontal overflow, and does every interactive
  element still leave the doc readable if JS never runs (folds closed, step 1 visible)?

Then open it:
- Windows (PowerShell): `Start-Process "<absolute_path>.html"`
- macOS: `open "<path>.html"` · Linux: `xdg-open "<path>.html"`

Save it somewhere durable the user expects (a `docs/` folder if the repo has one), not a
temp dir — they'll keep and share it.

## Iterating

If the user asks to change/add/combine, edit the existing file with targeted edits (keep
TOC and section order consistent) rather than regenerating. Preserve what works.

A great explainer is one the user screenshots a section of and shares without editing —
and that the recipient understands without the conversation. Aim for that.
