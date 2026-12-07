// Optional narration provider: ElevenLabs text-to-speech, one mp3 per narration line; lines already present are skipped.
// node voice.mjs narration.json audio/ [--voice <voice_id>] [--dry]
// narration.json: { "voice": "<voice_id>", "lines": [ { "id": "s0_0", "text": "…", "spoken": "… (optional, what is actually said)" } ] }
// Configuration (environment variables, never written into the page):
//   ELEVENLABS_API_KEY   required (unless --dry)
//   ELEVENLABS_VOICE_ID  optional default voice; otherwise the "voice" field of narration.json; otherwise the premade voice "Daniel"
//   ELEVENLABS_MODEL     optional, default eleven_multilingual_v2
import fs from 'node:fs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null };
const voiceOpt = opt('--voice');
const dry = args.includes('--dry');
const [file, outDir] = args.filter(a => !a.startsWith('--'));
if (!file || !outDir) { console.error('usage: node voice.mjs narration.json audio/ [--voice id] [--dry]'); process.exit(2) }

const KEY = process.env.ELEVENLABS_API_KEY;
const n = JSON.parse(fs.readFileSync(file, 'utf8'));
const VOICE = voiceOpt || process.env.ELEVENLABS_VOICE_ID || n.voice || 'onwK4e9ZLuTAKqWW03F9';
const MODEL = n.model || process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';

// What is written is not what is said: spell out acronyms and units.
const spoken = t => t
  .replace(/\bAI\b/g, 'A I').replace(/\bPR\b/g, 'pull request')
  .replace(/(\d+) min\b/g, '$1 minutes').replace(/(\d+) h\b/g, '$1 hours').replace(/ ?%/g, ' percent')
  .replace(/[«»]/g, '').replace(/ +/g, ' ').replace(/ ([.,:;?!])/g, '$1').trim();

if (dry) { for (const l of n.lines) console.log(l.id, '|', l.spoken || spoken(l.text)); process.exit() }
if (!KEY) { console.error('ELEVENLABS_API_KEY is not set. Export it, or use another provider (see SKILL.md, "Narration").'); process.exit(2) }

fs.mkdirSync(outDir, { recursive: true });
let chars = 0;
for (const l of n.lines) {
  const f = `${outDir.replace(/\/$/, '')}/${l.id}.mp3`;
  if (fs.existsSync(f)) continue;
  const text = l.spoken || spoken(l.text);
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_64`, {
    method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, model_id: MODEL, voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.1, use_speaker_boost: true } }),
  });
  if (!r.ok) {
    const body = (await r.text()).slice(0, 300);
    // 402 paid_plan_required: a library voice is refused on the free plan; use a premade voice.
    console.error('ERROR', l.id, r.status, body); process.exit(1);
  }
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  chars += text.length;
  console.log('ok', l.id, text.length, 'chars');
}
console.log('characters used:', chars);
