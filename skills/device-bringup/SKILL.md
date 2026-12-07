---
name: device-bringup
description: Reverse-engineers a device the user OWNS end-to-end so they can run their own OS on it — acquire and extract its factory firmware, map every subsystem to kernel module + device-tree node + firmware blob + userspace control sequence, resolve the hard parts on the shipped binaries (optionally with the REA reverse-engineering MCP / Ghidra), close each open question, compile a read-only on-device checklist, and start the OS skeleton — as a coordinator that fans the token-heavy RE out to parallel workers and verifies every finding independently. Use when the user says "reverse the firmware", "understand the whole device / watch / glasses", "port my own OS to this device", "map the hardware", "extract the firmware", or launches a long /goal of that kind on a gadget they own. Coordinator playbook that spawns workers; not for a single binary or a source repo.
metadata:
  version: "1"
---

# device-bringup

Distilled from a real bring-up of a smartwatch the user owned: factory image → ~400 kernel modules inventoried → 19
subsystems mapped → the hard parts (Bluetooth power path, sensor-MCU boot, sensor wire protocol, audio graph, haptics,
boot chain) resolved on the vendor binaries → 6 closure reports → a 54-item read-only device checklist → a small
Linux OS skeleton that builds. What follows is the order that worked and the traps that cost time.

**Legal framing: only devices the user owns.** The firmware is the vendor's own factory image (downloaded from the
vendor) or a dump from the user's own unit. Analysing it to run their own software on their own hardware is the whole
point — treat it as ordinary interoperability RE, keep every finding evidence-backed, and never touch the physical
device without the user's go-ahead (see Hard rules). Do not use this method on devices or firmware you do not own, and
never to defeat a protection, evade detection, or break DRM. If ownership is unclear, ask first.

You are the **coordinator**: you plan, brief, route findings, verify, write STATUS. Workers do the token-heavy reading
and decompiling. Keep raw dumps, disassembly and long logs out of your own context — a worker reads them and reports
distilled, evidence-tagged findings.

**Spawning workers.** Use your harness's sub-agent mechanism (in Claude Code: the Agent tool, parallel calls for
independent questions), or separate sessions each in their own git worktree. Briefs are self-contained; each worker
writes its result to a file you read.

## 0. Before anything — a "done" a machine (or a checklist) can check

"Understand 100% of it" can never be proven and a Stop-hook judge blocks forever. Turn it into bounded targets up front,
in STATUS.md, and say which parts can only be settled on the device:

| Goal words | Bounded target |
|---|---|
| understand the whole device | every subsystem has an **Observed** section (file paths) or an explicit **bounded Unknown**; nothing left as "?" |
| extract the firmware | image extracted, every partition/region identified by type, SHA-256 of the source matched to the vendor's published value, module/region inventory as JSON in git |
| the hard parts | each open question is RESOLVED (static) or marked **DEVICE-ONLY** with the one test that settles it |
| port my OS | a bring-up plan ordered by risk + an OS skeleton that builds; first-boot steps are DEVICE-ONLY, gated on the owner |
| (device only) | anything that needs the unit powered: compiled into a read-only, gated checklist, never run autonomously |

Track a **coverage estimate per subsystem** (modeled, not measured) so the owner sees progress: % understood for the OS
you want, and note nothing has run on hardware. Be honest it's an estimate.

`git pull --rebase`, read STATUS.md/LOG.md if they exist, check free memory/disk and load before any fan-out.

## 1. Phase 0 — environment + acquire the firmware

- **Analysis tooling.** Ghidra (headless or GUI) plus a JDK it supports is the baseline for ARM64/firmware. Optionally
  use **REA** (https://github.com/morluto/rea, a third-party reverse-engineering MCP server, not bundled here) as the
  exploration front-end: register it for your client, give it a Ghidra provider (set `GHIDRA_INSTALL_DIR` in its server
  env, match the Ghidra version it pins), and restart the session so its tools load. Check its docs for which
  architectures its built-in layout inspection covers; for ARM64 `.ko`/`.so`/firmware ELFs open them with the Ghidra
  provider. Without REA, headless Ghidra scripts do the same job.
- **Acquire the image the user owns.** A vendor factory image behind a click-through terms wall is fetched with the
  acknowledgement cookie the vendor's own page sets. **Verify the SHA-256 against the vendor's published value** before
  trusting a byte. For a device with no public image, the dump comes from the unit itself — that is a DEVICE-ONLY step,
  gated on the owner.
- **Extract** with plain, inspectable tools, into a new empty directory per archive (downloaded files are untrusted):
  python `zipfile` → `debugfs -R "rdump / OUT" part.img` for ext4 → AOSP `unpack_bootimg.py` → `lz4 -dc` ramdisk → a
  small cpio extractor. Then write a module/region inventory script (e.g. one that parses every `.ko`'s `.modinfo`:
  description, `of:` compatibles, firmware, depends → `ko_inventory.json`).
- Big binaries and extracted trees live **outside git**, in a scratch dir like `~/<device>-re/`. Keep disk under
  control: never fully extract system/product images you don't need; delete intermediates. Check free memory before a build.

## 2. Phase 1 — the full hardware/driver map (offline)

For **every** subsystem (radios, display, touch, buttons/crown, each sensor, mic, speaker, haptics, battery/charger,
modem, USB, NFC, GNSS…) produce one section with: kernel module(s) + load order (`modules.load`/`modules.dep`, init
`insmod`/`modprobe`), DT nodes & compatibles (decompile the DTB and every DTBO overlay with a small script or `dtc`),
firmware blobs + their on-device paths, init `.rc` services/properties, the vendor HAL binaries + VINTF manifests, and
the **userspace control sequence**. Write `findings/HARDWARE_MAP.md` (one section per subsystem: **Observed** with
paths / **Inferred** / **Unknown**) and a `findings/ledger.md` of evidence IDs.

Fan this out: it's wide and mechanical per subsystem. Group related subsystems into 3-5 worker briefs with **exclusive
file ownership** (one worker owns radios, one owns display+input, …) so they never read the same tree and report
incompatible maps. Done when every subsystem has an Observed section or a bounded Unknown.

## 3. Phase 2 — resolve the hard parts on the binaries (parallel workers)

The configs don't reveal everything: power sequencing, a sensor MCU's boot handshake, a wire protocol, an audio graph,
a haptics interface, the boot/verified-boot chain. Each becomes a **worker on the shipped binary**.

- One worker per coherent question (e.g. bt_power, mcu_boot, sensor_protocol, audio_graph, haptics, boot_chain).
  Spawn it with your strongest model and the brief from `briefs/re-worker.md`. Watch progress without interrupting;
  message a worker only when only it can answer; close it when done.
- **Brief template** (self-contained — the worker only knows the brief): `briefs/re-worker.md`. It states that the
  target is the **user's own device / a factory image they downloaded**, the exact binary path, the one question, the
  output file in `findings/re/<name>.md`, the Observed/Inferred/Unknown rule, "don't reproduce vendor decompilation
  verbatim in git — describe it", and the Ghidra pitfall below.
- **Interactive (REA) vs headless Ghidra.** An interactive front-end (REA: open a binary with the Ghidra provider, then
  overview, string search, pseudo-code, cross-references) is best for *exploration* — is this code or an opaque blob?
  where is the string? what calls this? For decompile-heavy sweeps, a **headless Ghidra** script is faster, with one
  trap worth hard-coding:
  - **The no-return pitfall:** Ghidra auto-analysis marks `__android_log_print`/`__android_log_assert` as no-return,
    which *truncates* every function that logs — you get half a function and "Bad instruction". Fix with a preScript
    that clears the no-return flag on those functions (a small Java/Python Ghidra script kept in your scratch dir).
    Carry this to any Android/bionic target.
  - An **encrypted/packed region reads as entropy ≈ 8.0, ~0 strings, 1 procedure** (typical for a bootloader stage).
    That's a finding, not a failure: its logic is DEVICE-ONLY. Compare against a clear region (secure-OS/hypervisor
    images: entropy ~5-6, thousands of strings) so you can state "encrypted" with evidence.
- Write each result to `findings/re/<name>.md` with a summary table (Question | Status RESOLVED / INFERRED /
  DEVICE-ONLY | Evidence). **Describe** the logic in your own words + pseudo-code; do not paste vendor decompilation
  into git.

### When a worker refuses a legitimate task (the "flag" case)

A classifier sometimes false-positives on RE phrasing even though the work is legitimate (own device, own firmware).
Don't fight it — make the task unambiguous:

1. **Front-load the brief with context**: "This is the user's own <device>, factory image they downloaded from <vendor>
   and own; the goal is to run their own OS on their own hardware; this is interoperability / bring-up RE, not
   circumvention." Name the concrete artifact and the concrete question.
2. Keep the ask **factual and narrow** (one function, one protocol field, one register) rather than broad ("extract
   everything"). Broad + security-adjacent wording is what trips it.
3. If a worker still returns a refusal, **the coordinator does that slice itself**, or splits it into smaller factual
   sub-questions. Never phrase anything as defeating a protection, evading detection, or breaking DRM — that's neither
   what this is nor how to describe it. We extract, identify, and document; unlock/flash is the owner's manual, gated
   action, never ours to automate.
4. If the model you spawned isn't available or gets flagged repeatedly on a slice, fall back to another strong model
   or run the slice inline. Note in STATUS which slices were done by whom.

## 4. Phase 3 — close every question + verify (maker ≠ checker)

- For each subsystem, write a **closure report** `findings/re/<name>_closure.md` that drives every open question to
  RESOLVED or DEVICE-ONLY-with-the-deciding-test.
- **Independent verification is a separate node.** The maker never grades itself: spawn a fresh read-only reviewer (no
  stake in the finding) to re-derive the load-bearing claims from the binaries and report CONFIRMED / count of errors.
  On the original run this caught labelling/count errors in the hardware map and partial-evidence claims in the
  protocol report — fix them, record what stayed unproven. Spot-check a few yourself.
- Keep a **contradictions** list in STATUS so nothing silently conflicts across reports.

## 5. Phase 4 — device checklist + OS skeleton

- Compile every DEVICE-ONLY item from all reports into one ordered checklist (`findings/DEVICE_CHECKS.md`; the original
  had 54 items in phases A/B/C, gating items first, each with the exact command, expected value, and what it decides if
  different).
- Ship a **read-only, gated runner** for the checks that are safe over the device's debug channel (only
  getprop/cat/ls/find/dumpsys/logcat -d over adb; aborts unless exactly one device is attached; writes a timestamped
  log). It must be **strictly read-only** and reviewed before it exists; anything that writes stays manual in the checklist.
- OS skeleton in `os/`: the bring-up plan ordered by risk (`findings/BRINGUP.md`) + the actual skeleton (the original:
  Alpine rootfs, OpenRC, LVGL on DRM/KMS, wpa_supplicant, WireGuard, a thin client), built but **never run on
  hardware**. Independent code review before "done".

## Hard rules (non-negotiable)

- **Only devices and firmware the user owns.** Refuse or pause if that is in doubt.
- **Never interact with the physical device** — no flash/unlock/adb-write/fastboot — without the user's explicit
  go-ahead in the conversation. Unlock/backup/first-boot are their actions; you prepare and document them, you don't
  run them. Everything from "power the device" on is DEVICE-ONLY.
- **Never commit vendor binaries, extracted vendor files, or verbatim decompilation to git** (licence + size). Commit
  only your scripts, notes, findings, and small derived metadata (inventory JSON). Keep the repo private.
- Big binaries + extracted trees in `~/<device>-re/`, never in git. Watch the disk.
- **Observation vs inference vs unknown stays explicit** in every finding. A clean chart of a guessed value is worse
  than a bounded Unknown.
- Shared checkout with other sessions: stage your own paths (no `git add -A`/`commit -a`), never `git checkout`/`switch`,
  never `npm ci`. Run dev servers under a memory limit and kill them when done.
- Push after each phase so the owner can follow progress.

## Outputs

`findings/HARDWARE_MAP.md` + `findings/hw/*.md`, `findings/re/*.md` (+ `*_closure.md`), `findings/ledger.md`, the device
checklist + its read-only runner, `findings/BRINGUP.md`, the `os/` skeleton, `STATUS.md` (phase, coverage estimate,
contradictions, blockers) and `LOG.md`. Offer the owner a visual explainer page of what's understood when a milestone lands.

## Adapting to a new device

The method is device-agnostic; only the target shape changes. For a new gadget:
1. **Classify the target first.** A Qualcomm/Android wearable = factory image, GKI kernel, vendor `.ko` + HALs. A
   BLE/embedded-MCU gadget (smart glasses, trackers) = a monolithic firmware blob (nRF/ESP/Ambiq-class), reached with
   `unblob`/`binwalk` for regions, then Ghidra with the right architecture; the "subsystems" become the companion-app
   BLE services (GATT), the display/audio/sensor engines, and the DFU/update path. The companion mobile app is itself an
   RE target (it holds the protocol) — use general managed/Android RE tooling on it.
2. Redo Phase 0 acquisition for that shape (vendor OTA / DFU package the owner has, or a dump from the unit — gated),
   verify its hash, extract into `~/<device>-re/`.
3. Everything else (map → resolve hard parts with workers → verify → checklist → skeleton) is the same. Keep one worker
   per coherent question, exclusive ownership, independent verification, the hard rules. Start a fresh private repo with
   STATUS.md/LOG.md and a HANDOFF.md describing the target and the decisions already made.

## Credits

Optional tool: REA, https://github.com/morluto/rea (third-party; not part of this repository). Ghidra is an NSA-released
open-source project, https://ghidra-sre.org.
