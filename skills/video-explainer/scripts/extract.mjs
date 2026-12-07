// Long format: pulls the captions out of the scenes (scenes.push({… cap:[[t,"text"],…]})) into narration.json, ids s<scene>_<line>.
// node extract.mjs page.html narration.json [voice_id]
import fs from 'node:fs';
const [page, out, voice] = process.argv.slice(2);
const src = fs.readFileSync(page, 'utf8');
const lines = [];
src.split('scenes.push(').slice(1).forEach((c, i) => {
  const part = c.split('build(r)')[0];
  const re = /\[([\d.]+),"((?:[^"\\]|\\.)*)"\]/g; let m, j = 0;
  while ((m = re.exec(part))) lines.push({ id: `s${i}_${j++}`, text: m[2] });
});
const previous = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
// keep the hand-written "spoken" fields for an unchanged text
const spoken = Object.fromEntries((previous.lines || []).filter(l => l.spoken).map(l => [l.id + '|' + l.text, l.spoken]));
for (const l of lines) if (spoken[l.id + '|' + l.text]) l.spoken = spoken[l.id + '|' + l.text];
fs.writeFileSync(out, JSON.stringify({ voice: voice || previous.voice || 'onwK4e9ZLuTAKqWW03F9', lines }, null, 1));
console.log(lines.length, 'lines →', out);
