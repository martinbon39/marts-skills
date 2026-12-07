// Embeds the voices in the page: replaces /*VOICES*/ with window.VOICES = { <name>: { <id>: { src, d, words? } } }.
// node assemble.mjs page.html out.html alice=audio/alice [bob=audio/bob …]
// d = duration in seconds, computed for mono mp3 at 64 kbit/s (the format voice.mjs, voice-local.py and import-audio.sh produce).
import fs from 'node:fs';
import path from 'node:path';

const [page, out, ...sets] = process.argv.slice(2);
if (!page || !out || !sets.length) { console.error('usage: node assemble.mjs page.html out.html name=folder …'); process.exit(2) }
const html = fs.readFileSync(page, 'utf8');
if (!html.includes('/*VOICES*/')) { console.error('No /*VOICES*/ marker in', page); process.exit(2) }

const duration = b => {
  let off = 0;
  if (b.slice(0, 3).toString() === 'ID3') off = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  return +((b.length - off) * 8 / 64000).toFixed(2);
};
const VOICES = {};
for (const set of sets) {
  const [name, folder] = set.split('=');
  VOICES[name] = {};
  for (const f of fs.readdirSync(folder).filter(f => f.endsWith('.mp3')).sort()) {
    const b = fs.readFileSync(path.join(folder, f));
    const id = f.slice(0, -4), wf = path.join(folder, id + '.words.json');
    VOICES[name][id] = { src: 'data:audio/mpeg;base64,' + b.toString('base64'), d: duration(b) };
    // the words and their start time (voice-local.py): to sync an animation to a word
    if (fs.existsSync(wf)) VOICES[name][id].words = JSON.parse(fs.readFileSync(wf, 'utf8'));
  }
}
const result = html.replace('/*VOICES*/', 'window.VOICES=' + JSON.stringify(VOICES) + ';');
if (/sk_[0-9a-f]{20,}/.test(result)) { console.error('An API key is in the page: nothing written.'); process.exit(1) }
fs.writeFileSync(out, result);
for (const [n, v] of Object.entries(VOICES)) console.log(n, Object.entries(v).map(([k, x]) => `${k} ${x.d}s`).join(' · '));
console.log(out, (result.length / 1e6).toFixed(2), 'MB');
