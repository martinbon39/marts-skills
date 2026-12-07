#!/usr/bin/env node
// Installs the player (scripts/player/) into a video page, new or already published, replacing the previous one.
//   node player.mjs page.html [out.html]     (without out.html: rewrites the page)
// Replaces: the player CSS rules, the <div class="player"> block, and the player JS from "/* ---------- player ---------- */" to the end of the IIFE.
import fs from 'fs';
const d=new URL('./player/',import.meta.url).pathname;
const [src,dst=src]=process.argv.slice(2);if(!src){console.error('usage: player.mjs page.html [out.html]');process.exit(1)}
let s=fs.readFileSync(src,'utf8');const css=fs.readFileSync(d+'player.css','utf8').trim(),html=fs.readFileSync(d+'player.html','utf8').trim(),js=fs.readFileSync(d+'player.js','utf8').trim();
// CSS: the marked block, or the old rules one by one
if(/\/\* player:start \*\//.test(s))s=s.replace(/\/\* player:start \*\/[\s\S]*?\/\* player:end \*\/\n?/,'');
else s=s.replace(/<style>[\s\S]*?<\/style>/,st=>st.replace(/^\.(player|screen|play|ctrl|time|bar|vol|cap)(?![\w-])[^{\n]*\{[^}]*\}[ \t]*\n/gm,''));
s=s.replace('</style>',css+'\n</style>');
// markup
const m=s.match(/<!--player-->[\s\S]*?<!--\/player-->\n?/)||s.match(/<div class="player" id="player">[\s\S]*?\n<\/div>\n/);
if(!m){console.error('block <div class="player" id="player"> not found');process.exit(1)}
s=s.replace(m[0],html+'\n');
// JS
const a=s.indexOf('/* ---------- player ---------- */'),END='/* ---------- /player ---------- */';
let b=s.indexOf(END,a);if(b>=0)b+=END.length+1;else{const m=a<0?null:/\}\)\(\);\s*<\/script>/.exec(s.slice(a));b=m?a+m.index:-1}   // the marked end, else the end of the IIFE
if(a<0||b<a){console.error('player JS not found');process.exit(1)}
s=s.slice(0,a)+js+'\n'+s.slice(b);
// the shortcuts line under the video
s=s.replace(/Space: play or pause\.[\s\S]*?(?=Facts|<\/p>)/,'Space: play or pause. ← →: previous or next line. J, L: 10 seconds. ↑ ↓: volume. M: mute. C: captions. S: speed. F or double-click: full screen. ');
fs.writeFileSync(dst,s);console.log(`player installed: ${dst}`);
