"""Free local narration on the CPU: Kyutai Pocket TTS (MIT licence). No account, no network once the model is cached.

Same input and output as voice.mjs: narration.json -> audio/<id>.mp3 (64 kbit/s, what assemble.mjs reads), skipping lines
already present. Also writes audio/<id>.words.json: the words and their start time, re-read by faster-whisper, so an
animation can be synced to a word (`WORD('v07', 'outside')`).

  python3 -I voice-local.py narration.json audio/ [--voice alba] [--lang english] [--dry]

Setup (once): a virtualenv with `pip install pocket-tts faster-whisper num2words scipy`, and ffmpeg on the PATH.
Set VOICE_TTS_HOME to the folder where the model cache should live (default ~/.local/share/video-tts).

--voice: a name from the Pocket TTS catalogue (alba, marius, javert, jean, fantine, cosette, eponine, azelma, ...), or a
local .wav (5 to 15 s of clean speech, from a person who agreed to it): Pocket TTS clones the voice of the clip.
--lang:  the Pocket TTS model language (default english). The language code of the transcript check is its first two letters.
"""
import json, os, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(os.environ.get("VOICE_TTS_HOME", Path.home() / ".local/share/video-tts"))
os.environ.setdefault("HF_HOME", str(ROOT / "hf"))

def spoken(t: str) -> str:
    """What is written is not what is said: same rewriting as voice.mjs."""
    t = re.sub(r"\bAI\b", "A I", t); t = re.sub(r"\bPR\b", "pull request", t)
    t = re.sub(r"(\d+) min\b", r"\1 minutes", t); t = re.sub(r"(\d+) h\b", r"\1 hours", t); t = re.sub(r" ?%", " percent", t)
    t = re.sub(r"[«»]", "", t); t = re.sub(r" +", " ", t)
    return re.sub(r" ([.,:;?!])", r"\1", t).strip()

def main():
    a = sys.argv[1:]
    dry = "--dry" in a; a = [x for x in a if x != "--dry"]
    opts = {}
    for flag in ("--voice", "--lang"):
        if flag in a:
            i = a.index(flag); opts[flag] = a[i + 1]; del a[i:i + 2]
    if len(a) != 2:
        sys.exit(__doc__)
    file, out = Path(a[0]), Path(a[1])
    lang = opts.get("--lang", "english")
    n = json.loads(file.read_text())
    # "pronunciation": words this voice reads badly, replaced everywhere ("Nginx" -> "engine x")
    pr = n.get("pronunciation", {})
    say = lambda t: re.sub("|".join(rf"\b{re.escape(k)}\b" for k in pr), lambda m: pr[m[0]], t) if pr else t
    lines = [(l["id"], say(l.get("spoken") or spoken(l["text"]))) for l in n["lines"]]
    if dry:
        for i, t in lines: print(i, "|", t)
        return
    out.mkdir(parents=True, exist_ok=True)
    todo = [(i, t) for i, t in lines if not (out / f"{i}.mp3").exists()]
    if todo:
        import scipy.io.wavfile as wav
        from pocket_tts import TTSModel
        model = TTSModel.load_model(language=lang)
        name = opts.get("--voice") or n.get("local_voice") or "alba"
        state = model.get_state_for_audio_prompt(name)
        for i, t in todo:
            audio = model.generate_audio(state, t)
            with tempfile.NamedTemporaryFile(suffix=".wav") as w:
                wav.write(w.name, model.sample_rate, audio.numpy())
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", w.name, "-ac", "1", "-ar", "44100", "-b:a", "64k", str(out / f"{i}.mp3")], check=True)
            print("ok", i, len(t), "chars", flush=True)
    # The words and their start time, re-read WITHOUT the expected text: to sync the picture to the voice, and to measure
    # what the voice really said (word distance to the text; above 25 %, rewrite `spoken` or change voice).
    from faster_whisper import WhisperModel
    w = None
    from num2words import num2words
    code = lang[:2]
    def digits(s):
        # whisper writes numbers as digits ("0.6", "7h", "100%"): spell them out before comparing
        s = re.sub(r"(\d+)\s*h\b", r"\1 hours", s).replace("%", " percent")
        s = re.sub(r"(\d+)\s*[.,]\s*(\d+)", lambda m: f"{num2words(int(m[1]), lang=code)} point {num2words(int(m[2]), lang=code)}", s)
        return re.sub(r"\d+", lambda m: num2words(int(m[0]), lang=code), s.replace(",", ""))
    norm = lambda s: re.sub(r"[^a-zà-ÿ' ]", " ", digits(s).lower().replace("-", " ")).split()
    def distance(a, b):
        d = list(range(len(b) + 1))
        for i, x in enumerate(a, 1):
            p, d[0] = d[0], i
            for j, y in enumerate(b, 1):
                p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
        return d[len(b)] / max(1, len(a))
    for i, t in lines:
        f = out / f"{i}.words.json"
        if f.exists(): continue
        w = w or WhisperModel("small", device="cpu", compute_type="int8")
        segs, _ = w.transcribe(str(out / f"{i}.mp3"), language=code, word_timestamps=True)
        words = [{"w": x.word.strip(), "t": round(x.start, 2)} for s in segs for x in (s.words or [])]
        e = distance(norm(t), norm(" ".join(x["w"] for x in words)))
        f.write_text(json.dumps(words, ensure_ascii=False))
        print(f"words {i} distance {e*100:.0f} %{'  <- CHECK' if e > .25 else ''}: {' '.join(x['w'] for x in words)}", flush=True)

if __name__ == "__main__":
    main()
