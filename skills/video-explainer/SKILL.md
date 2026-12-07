---
name: video-explainer
description: Builds a narrated motion-design explainer video as one self-contained HTML page (pure HTML/JS, deterministic scenes, embedded voice-over, custom player with captions). Use when the user asks for "a video", "a motion design", "explain it to me as an animation", "make a video that explains X", or wants a topic understood by anyone in a few minutes. Not for a document to read (use visual-explainer) and not for a real .mp4 file.
---

# Narrated explainer video

One standalone page: a 1280x720 stage scaled to fit, scenes drawn by a deterministic `render(t)` (you can jump anywhere), and a narration embedded as base64 audio. The voice comes from a configurable, optional provider (see "Narration"). The result opens anywhere, phones included: open the file in a browser or put it on any static host.

## What makes the video understandable

1. **The voice explains, the picture shows.** On screen: one word or one short phrase per shot, never a paragraph. Captions are drawn on the picture, behind a button, off by default.
2. **One idea per shot, about 4 seconds**, and only one object moving at a time.
3. **Jargon, yes, but explained.** The voice says the real term (postcode, customs clearance, `ETA`), then what it means concretely ("the code that tells the machine which slot a letter goes into"). On screen, the term is a monospace label (class `code`) laid on the object it names. Values are the real ones, checked in the code.
4. **Everyday objects**: envelope, folder, gauge, cursor that clicks, a character.
5. **One line of narration = 10 to 15 words**, written as it is spoken ("The machine reads it, and guesses which route it takes.").

Three styles are mocked up on the same story in `examples/short-three-styles.html`:
- **A · Pictos**: cream background, flat shapes in bold colors, Fredoka font, one giant word. For everyone.
- **B · Metaphor** (a mail-sorting office): a set, a robot, a character. For a pitch.
- **C · The real screen**: the simplified interface with a cursor. To learn where to click.

For depth, do not stop at a 17-second story: **the map and camera** model (`examples/letter-journey-map.html`, narration in `examples/letter-journey-map.narration.json`). A 4900x1900 world where each step of a flow is a station on a road; a tracked object (the letter) travels from station to station; the camera zooms on the station the voice is talking about, then pulls back to the overview. Each station shows the mechanism (gates that refuse, a counter, successive sorts that narrow the choice), with short values on screen ("9:00 · 17:00", "1 of 800") and the detail spoken. Timing comes from the narration: each line opens a shot, `B[id]` is its start, animations are written `B.v07 + 2.4`. For a new flow: one station per real step in the code, one traveller per case to show (the letter that goes straight through, the one that is held at a gate).

## The default standard

Every new video starts from `examples/letter-journey-map.html` and keeps, without asking again:
- **The content**: real jargon plus a concrete explanation, one flow followed end to end, values verified in the code or data.
- **The design**: map and camera, cream background, Fredoka, monospace labels for technical terms.
- **The player**: `scripts/player/` (CSS, markup, JS). Controls sit on the picture and hide during playback. The bar has one segment per line and a hover bubble showing the time and the line. It offers play, previous and next line, volume (slider opens on hover), speed (1, 1.25, 1.5, 2, 0.75; the voice pitch is kept), captions on the picture (off by default, 72 characters at most, synced to the words) and full screen. In full screen the picture keeps its 16:9 in the center with black bars, and without a fullscreen API (iPhone) the player falls back to a fixed window. The sound is one single track in one `<audio>` element unlocked on click (Safari included): the lines are laid at their start time by an `OfflineAudioContext`, and the track is the clock. Shortcuts: Space or K, left/right arrows, J and L (10 s), up/down arrows, M, C, S, F, double-click. Volume, captions and speed are remembered (localStorage, guarded).
  **Installing the player** in a new or already published page: `node scripts/player.mjs page.html [out.html]`. It replaces the previous player (CSS rules between `player:start` and `player:end`, the `<!--player-->` block, and the JS from `/* ---------- player ---------- */` to the end of the file) and the shortcuts line. The page must provide `IDS`, `TEXTS`, `B`, `FIN`, `DURATION`, `VO` or `window.TRACK`, and `scene(stage)`. The map example already has them.

## Procedure

1. **Facts first.** If the subject is code or a database, delegate the reading to parallel sub-agents with exclusive scopes (in Claude Code, the Agent tool), then check the 3 or 4 key values yourself. The video simplifies, it does not invent. Check the **order** of the steps and **where** each rule applies: a rule drawn at the wrong place in the flow teaches the wrong thing (for example, drawing customs checks at the mailbox, when they only happen at the border, and a failed item is held rather than destroyed).
2. **Write the script before the code**: the list of shots, and for each the line spoken and the word on screen. Read it as someone who does not know the subject.
3. **Build the page** from an example (by default, the map and camera):
   - end-to-end flow: `examples/letter-journey-map.html` and its `.narration.json`; camera in `CAM=[[start, x, y, zoom, duration]]`, paths with `track([[time, x, y], ...], t)`, labels enlarged in the overview (`Math.max(1, .42/z)`);
   - short (one story, under 30 s, several variants side by side): `examples/short-three-styles.html`, fixed timing `BEATS=[[id, start]]`, helpers `el/put` (placement by the center) and `ab/tf` (interface placement by the corner);
   - long, in chapters: scenes as `{t, c, d, cap:[[start,"text"]], build(root) -> render(t)}` pushed with `scenes.push(...)`; `scripts/extract.mjs page.html narration.json` pulls the captions of such a page into a narration file. With a voice, each line lasts at least its sentence + 0.35 s so the animation waits for the end of the sentence instead of being cut.
   The marker `<script>/*VOICES*/</script>` must stay in the page: `assemble.mjs` fills it.
4. **Narration** (see the next section). Mount the scenes while the audio is being generated (estimated timing), then re-sync when the word timings arrive.
5. **Verify** (the maker does not grade itself). Serve the folder over HTTP (`python3 -m http.server <port> --directory <folder>`; some browser tools block `file:` URLs), then in the browser:
   - a contact sheet at 5 or 6 instants per scene (the map example exposes `window.__scene` and `window.__B`: build in the page a grid of small `.stage` at scale 360/1280, call `__scene(stage)(t)` for each instant, take one screenshot of the grid): overlaps, cut-off text;
   - the voice: click play, then compare `window.__audio().t` with `window.__T()` (same value within 0.05 s), after a jump (`__seek`) and at 1.5x speed; `__audio().ready` must become `true` in under 2 s;
   - full screen (button) at 1280x900 and 1600x700: `#screen` fits the window, in 16:9, centered;
   - 390 px wide: no horizontal scroll.
   Stop the server afterwards.
6. **Deliver**: the single HTML file, with its duration and what was verified.

## Narration

The voice is optional and the provider is yours to choose. Everything below produces the same thing: one `<id>.mp3` per line in a folder (mono, 64 kbit/s), which `assemble.mjs` embeds. Without any audio the video still plays, with estimated timing and captions.

Write `narration.json` first:

```json
{ "voice": "<provider voice id>", "local_voice": "alba",
  "lines": [ { "id": "v01", "text": "caption text", "spoken": "what is actually said" } ] }
```

`text` is the caption (numbers as digits, 72 characters at most per chunk). `spoken` is what the voice reads: numbers in words ("one thousand six hundred"), acronyms spelled ("R and D", "A I"), identifiers made pronounceable (`parcel_slip` -> "parcel slip"), proper names phonetic if needed. A line without `spoken` gets a default rewrite (acronyms, units, percent). An optional `"pronunciation": {"Nginx": "engine x"}` map rewrites words a voice reads badly.

Pick a provider:

- **ElevenLabs API (optional, configurable).** `scripts/voice.mjs`: `ELEVENLABS_API_KEY=... node scripts/voice.mjs narration.json audio/ [--voice <id>] [--dry]`. The key lives only in the environment, never in the page (`assemble.mjs` refuses to write a page that contains one). Voice: `--voice`, else `ELEVENLABS_VOICE_ID`, else the `voice` field, else the premade voice "Daniel". Model: `ELEVENLABS_MODEL`, default `eleven_multilingual_v2`. Existing mp3 files are skipped. Do a single line first to validate. `--dry` prints the spoken text without calling anything.
- **Any other TTS service or MCP tool** (a hosted text-to-speech, an MCP text-to-speech tool with an ElevenLabs model, a cloud voice API). Generate one clip per line, collect one URL per clip, then fetch and re-encode them: `printf 'v01 <url>\nv02 <url>\n' | scripts/import-audio.sh audio/` (needs curl and ffmpeg). If the service rate-limits, keep the job ids already returned, retry only the refused ones, in small batches.
- **Local and free: Pocket TTS** (Kyutai, MIT) on the CPU. `scripts/voice-local.py` (setup in its header: a virtualenv with `pocket-tts faster-whisper num2words scipy`, and ffmpeg). `python3 -I scripts/voice-local.py narration.json audio/ [--voice alba] [--lang english]`. It synthesizes the missing mp3 files itself, so run it on a folder of provider-made clips only when **all** the mp3 files are present (otherwise it would synthesize the missing ones with another voice).
- Use only voices you are allowed to use; never clone a person's voice without their consent.

Then, whatever the provider:

```bash
S=~/.claude/skills/video-explainer
python3 -I $S/scripts/voice-local.py narration.json audio/   # mp3 files already there: only writes <id>.words.json (word timings) and the whisper check
node $S/scripts/assemble.mjs page.html video.html voice=audio/
```

- The whisper check compares what was really said with `spoken`. Above 25 % distance: read the transcript, rephrase `spoken`, delete that mp3 and its `.words.json`, regenerate that single line.
- The `.words.json` files give the time of each word: `WORD('v07', 'outside')` returns the instant the voice says it. Sync animations on words, never on seconds typed by hand.
- The page's `window.VOICES` holds one set per name (`voice=audio/` above); the first set is the one played.
- The narration language is the user's language; pick a voice, a Pocket TTS `--lang` and `spoken` rewrites that match it.

## Credits

Local narration uses Kyutai Pocket TTS (MIT), faster-whisper and num2words. Examples load Fredoka, Inter and JetBrains Mono from Google Fonts (open licenses).
