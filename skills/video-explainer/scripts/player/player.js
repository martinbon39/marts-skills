/* ---------- player ---------- */
/* Expects from the page: IDS, TEXTS, B, FIN, DURATION, VO (voice per line) or window.TRACK (one ready-made audio track), scene(stage). */
const $=id=>document.getElementById(id);
const stage=$('stage'),screen=$('screen'),big=$('bigplay'),pl=$('player'),hud=$('hud'),cap=$('cap');
const bar=$('bar'),segsEl=$('segs'),knob=$('knob'),tip=$('tip'),timeEl=$('time');
const bplay=$('bplay'),bcc=$('bcc'),bvol=$('bvol'),volIn=$('vol'),bspeed=$('bspeed'),bfull=$('bfull');
const LD=typeof DUR!=='undefined'?DUR:Object.fromEntries(IDS.map(id=>[id,FIN[id]-B[id]]));
const nrmL=typeof nrm!=='undefined'?nrm:s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');
const VOL=typeof VO!=='undefined'?VO:null;
const render=scene(stage);
const fit=()=>stage.style.transform=`scale(${screen.clientWidth/1280})`;new ResizeObserver(fit).observe(screen);fit();

/* subtitles: each line is cut into chunks of at most 72 characters, timed on the first word spoken */
function cueStart(id,ci,word){const est=ci/TEXTS[id].length*LD[id],m=VOL&&VOL[id]&&VOL[id].words;if(!m)return B[id]+est;
  const k=nrmL(word);let best=null;for(const o of m){const n=nrmL(o.w);if(n&&(n.startsWith(k)||k.startsWith(n)&&n.length>=3)&&Math.abs(o.t-est)<3&&(!best||Math.abs(o.t-est)<Math.abs(best.t-est)))best=o}
  return B[id]+(best?best.t:est)}
const CHUNKS=[];
for(const id of IDS){const tx=TEXTS[id];let ci=0,prev=-1;
  for(const phrase of tx.split(/(?<=[.:;!?])\s+/)){const parts=[];let cur='';
    for(const piece of phrase.split(/(?<=,)\s+/)){if(cur&&(cur+' '+piece).length>72){parts.push(cur);cur=piece}else cur=cur?cur+' '+piece:piece}
    if(cur)parts.push(cur);
    for(const pt of parts){const i=tx.indexOf(pt,ci);ci=i+pt.length;const t=Math.max(prev+.4,cueStart(id,i,pt.split(/\s+/)[0]));prev=t;CHUNKS.push({id,t,txt:pt})}}}
const chunk=()=>{let m=null;for(const x of CHUNKS){if(x.t<=T+.05)m=x;else break}return m&&T<FIN[m.id]+.6?m.txt:''};

/* settings kept between visits */
const getPref=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},setPref=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const SPEEDS=[1,1.25,1.5,2,.75];
let T=0,on=false,last=null,cc=!!getPref('video.cc',false),vol=+getPref('video.vol',1),muted=!!getPref('video.muted',false),rate=+getPref('video.rate',1);if(!SPEEDS.includes(rate))rate=1;

/* sound: one continuous track played by a single <audio> element, unlocked on click (Safari included), which also serves as the clock.
   The separate lines are laid out in advance at their start time in one track (OfflineAudioContext); the speed setting keeps the pitch of the voice. */
const SILENCE='data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';   /* 0.1 s of real silence: Safari refuses to play an empty file */
const aud=new Audio();aud.preload='auto';aud.preservesPitch=true;aud.webkitPreservesPitch=true;let ready=false,wantPause=false;
const stopAudio=()=>{if(!aud.paused){wantPause=true;aud.pause()}};
const playAudio=()=>aud.play().catch(e=>{if(e&&e.name==='NotAllowedError'&&on)setPlay(false)});   /* refused (iOS interruption): stop instead of advancing without voice */
function wav(buf){const d=buf.getChannelData(0),n=d.length,ab=new ArrayBuffer(44+n*2),v=new DataView(ab),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
  w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,buf.sampleRate,true);v.setUint32(28,buf.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){const s=Math.max(-1,Math.min(1,d[i]));v.setInt16(44+i*2,s<0?s*32768:s*32767,true)}return new Blob([ab],{type:'audio/wav'})}
function b64(u){const b=atob(u.slice(u.indexOf(',')+1)),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a.buffer}
async function buildAudio(){
  if(window.TRACK){aud.src=window.TRACK;ready=true;return}
  if(!VOL)return;const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OAC)return;
  const sr=24000,oc=new OAC(1,Math.ceil((DURATION+1)*sr),sr);
  const bufs=await Promise.all(IDS.map(id=>VOL[id]?new Promise((ok,ko)=>oc.decodeAudioData(b64(VOL[id].src),ok,ko)).catch(()=>null):null));
  IDS.forEach((id,i)=>{if(!bufs[i])return;const s=oc.createBufferSource();s.buffer=bufs[i];s.connect(oc.destination);s.start(B[id])});
  const rendered=await new Promise(ok=>{oc.oncomplete=e=>ok(e.renderedBuffer);const p=oc.startRendering();if(p&&p.then)p.then(ok)});
  aud.src=URL.createObjectURL(wav(rendered));ready=true;if(on)sync()}
buildAudio().catch(()=>{});
const hasSound=!!(VOL||window.TRACK);if(!hasSound)$('volbox').style.display='none';
const audioEnd=()=>(aud.duration||Infinity)-.1;
function sync(){if(!ready||aud.src===SILENCE)return;aud.playbackRate=rate;
  if(!on||T>=DURATION-.05){stopAudio();return}
  if(T>=audioEnd())return;   /* past the end of the track the picture runs alone: no resync */
  if(Math.abs(aud.currentTime-T)>.25&&!aud.seeking){try{aud.currentTime=T}catch(e){}}
  if(aud.paused)playAudio()}
/* a pause that does not come from the player (headphones removed, media keys, Control Center) stops the video */
aud.addEventListener('pause',()=>{if(wantPause){wantPause=false;return}if(on&&ready&&aud.src!==SILENCE&&!aud.ended&&T<audioEnd())setPlay(false)});

/* icons */
const SV=p=>`<svg viewBox="0 0 24 24" fill="currentColor">${p}</svg>`;
const I={play:SV('<path d="M7 4.5l13 7.5-13 7.5z"/>'),pause:SV('<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>'),
  full:SV('<path d="M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z"/>'),exitFull:SV('<path d="M8 4h2v6H4V8h4zM14 4h2v4h4v2h-6zM4 14h6v6H8v-4H4zM14 14h6v2h-4v4h-2z"/>'),
  vol:n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>${n===0?'<path d="M17 9l5 6M22 9l-5 6"/>':''}${n>=1?'<path d="M16.5 9.5a3.5 3.5 0 0 1 0 5"/>':''}${n>=2?'<path d="M19 7a7 7 0 0 1 0 10"/>':''}</svg>`};

/* the bar: one segment per line, like chapters */
const ENDS=IDS.map((id,i)=>i+1<IDS.length?B[IDS[i+1]]:DURATION),STARTS=IDS.map((id,i)=>i?B[id]:0);
const SEGS=IDS.map((id,i)=>{const s=document.createElement('span');s.style.flex=String(ENDS[i]-STARTS[i]);s.innerHTML='<b></b>';segsEl.appendChild(s);return s});
const mmss=x=>`${Math.floor(x/60)}:${String(Math.floor(x%60)).padStart(2,'0')}`;
const current=()=>{let c=null;for(const id of IDS)if(T>=B[id])c=id;return c||IDS[0]};
const posAt=x=>{const r=bar.getBoundingClientRect();return Math.max(0,Math.min(1,(x-r.left)/r.width))*DURATION};
function showTip(x){const t=posAt(x),r=bar.getBoundingClientRect();let k=0;for(let i=0;i<IDS.length;i++)if(t>=STARTS[i])k=i;
  const tx=TEXTS[IDS[k]],short=tx.length>90?tx.slice(0,88).replace(/\s+\S*$/,'')+'…':tx;
  tip.innerHTML=`<b>${mmss(t)}</b>${short.replace(/</g,'&lt;')}`;const w=tip.offsetWidth/2;tip.style.left=Math.max(w,Math.min(r.width-w,x-r.left))+'px';
  SEGS.forEach((s,i)=>s.classList.toggle('hov',i===k))}

function draw(){render(T);
  SEGS.forEach((s,i)=>s.firstChild.style.width=(100*Math.max(0,Math.min(1,(T-STARTS[i])/(ENDS[i]-STARTS[i]))))+'%');
  knob.style.left=(T/DURATION*100)+'%';const tt=`${mmss(T)} / ${mmss(DURATION)}`;if(timeEl.textContent!==tt)timeEl.textContent=tt;
  bar.setAttribute('aria-valuenow',Math.round(T));const c=cc?chunk():'';if(cap.textContent!==c)cap.textContent=c}
function seek(x){T=Math.max(0,Math.min(DURATION,x));if(ready){try{aud.currentTime=T}catch(e){}}draw();sync();wake()}
function setPlay(p){if(p&&T>=DURATION-.05)T=0;on=p;if(!p)stopAudio();bplay.innerHTML=p?I.pause:I.play;bplay.setAttribute('aria-label',p?'Pause':'Play');big.classList.toggle('off',p||T>.05);
  if(p&&ready&&aud.paused&&T<audioEnd()){try{aud.currentTime=T}catch(e){}aud.playbackRate=rate;playAudio()}
  else if(p&&!ready&&hasSound&&!aud.src){aud.src=SILENCE;aud.play().then(()=>{if(!ready)stopAudio()}).catch(()=>{})}   /* unlocks the element inside the click; the real track arrives right after */
  draw();sync();wake()}
function loop(ts){if(on&&last!=null){const live=ready&&aud.src!==SILENCE&&T<audioEnd(),waiting=live&&!aud.paused&&(aud.seeking||aud.readyState<3);
  /* the track leads; while it loads or seeks the picture waits; without a track, the browser clock */
  if(!waiting)T=Math.min(DURATION,live&&!aud.paused?aud.currentTime:T+(ts-last)/1000*rate);draw();sync();if(T>=DURATION){setPlay(false);big.classList.remove('off')}}last=ts;requestAnimationFrame(loop)}
requestAnimationFrame(loop);

/* the controls hide during playback and come back on any movement */
let idleTimer=null,onHud=false,drag=false;
function wake(){pl.classList.remove('idle');clearTimeout(idleTimer);idleTimer=setTimeout(()=>{if(on&&!onHud&&!drag)pl.classList.add('idle')},2600)}
pl.addEventListener('pointermove',wake);hud.addEventListener('pointerenter',()=>onHud=true);hud.addEventListener('pointerleave',()=>{onHud=false;wake()});
let touch=false,lastClick=0;
screen.addEventListener('pointerdown',e=>{touch=e.pointerType==='touch'});
screen.addEventListener('click',e=>{if(e.target.closest('.lx-hud,.lx-bigplay'))return;
  if(touch&&pl.classList.contains('idle')){wake();return}
  const n=Date.now();if(!touch&&n-lastClick<300){setPlay(!on);toggleFull();lastClick=0;return}   /* a double click cancels the first click */lastClick=n;setPlay(!on)});
big.onclick=e=>{e.stopPropagation();setPlay(true)};bplay.onclick=()=>setPlay(!on);
const phrase=d=>{const c=current(),i=IDS.indexOf(c);if(d>0){const n=IDS[i+1];if(n)seek(B[n])}else seek(T-B[c]>1.5?B[c]:B[IDS[Math.max(0,i-1)]])};
$('bprev').onclick=()=>phrase(-1);$('bnext').onclick=()=>phrase(1);

function applyVolume(){const v=muted?0:vol;aud.muted=muted;aud.applyVolume=vol;   /* on iPhone, volume is read-only: muted really silences */
 bvol.innerHTML=I.vol(v===0?0:v<.5?1:2);bvol.setAttribute('aria-label',muted?'Unmute':'Mute');
  volIn.value=Math.round(v*100);volIn.setAttribute('aria-valuetext',Math.round(v*100)+'%');setPref('video.vol',vol);setPref('video.muted',muted)}
volIn.oninput=()=>{vol=volIn.value/100;muted=vol===0;applyVolume()};
bvol.onclick=()=>{if(muted&&vol===0)vol=.8;muted=!muted;applyVolume()};
const setRate=r=>{rate=r;bspeed.textContent=(r===1?'1':String(r))+'×';setPref('video.rate',r);aud.playbackRate=r};
bspeed.onclick=()=>setRate(SPEEDS[(SPEEDS.indexOf(rate)+1)%SPEEDS.length]);
const setCC=v=>{cc=v;bcc.setAttribute('aria-pressed',cc);setPref('video.cc',cc);draw()};bcc.onclick=()=>setCC(!cc);

/* full screen: the picture keeps its 16:9 in the centre with black bars; falls back to a fixed window where there is no fullscreen API (iPhone) */
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
function toggleFull(){if(fsEl()){(document.exitFullscreen||document.webkitExitFullscreen).call(document);return}
  if(pl.classList.contains('pfull')){pl.classList.remove('pfull');document.documentElement.style.overflow='';updateFull();return}
  const rq=pl.requestFullscreen||pl.webkitRequestFullscreen;
  if(rq){const p=rq.call(pl);if(p&&p.catch)p.catch(()=>{pl.classList.add('pfull');document.documentElement.style.overflow='hidden';updateFull()})}else{pl.classList.add('pfull');document.documentElement.style.overflow='hidden';updateFull()}}
function updateFull(){const f=!!fsEl()||pl.classList.contains('pfull');bfull.innerHTML=f?I.exitFull:I.full;bfull.setAttribute('aria-label',f?'Exit full screen':'Full screen');requestAnimationFrame(fit)}
document.addEventListener('fullscreenchange',updateFull);document.addEventListener('webkitfullscreenchange',updateFull);bfull.onclick=toggleFull;

/* the bar, by finger and by mouse */
bar.addEventListener('pointerdown',e=>{drag=true;bar.classList.add('drag');bar.setPointerCapture(e.pointerId);seek(posAt(e.clientX));showTip(e.clientX);big.classList.add('off')});
bar.addEventListener('pointermove',e=>{showTip(e.clientX);if(drag)seek(posAt(e.clientX))});
bar.addEventListener('pointerup',()=>{drag=false;bar.classList.remove('drag');wake()});bar.addEventListener('pointercancel',()=>{drag=false;bar.classList.remove('drag')});
bar.addEventListener('pointerleave',()=>SEGS.forEach(s=>s.classList.remove('hov')));
bar.setAttribute('aria-valuemin',0);bar.setAttribute('aria-valuemax',Math.round(DURATION));

document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const c=e.target.closest?e.target:document.body;
  if(c.closest('textarea,select,[contenteditable],input:not([type=range])'))return;   /* the user is typing: the player takes nothing */
  const k=e.key.toLowerCase(),here=c===document.body||pl.contains(c);
  if((e.code==='Space'||e.key==='Enter')&&c.closest('button'))return;   /* Space on a button: the button, not playback */
  if(e.key.startsWith('Arrow')&&(c.matches('input[type=range]')||!here))return;   /* arrows: the volume slider, or scrolling outside the player */
  if(e.code==='Space'&&!here)return;
  if(k==='m'){bvol.click()}else if(k==='c'){setCC(!cc)}else if(k==='f'){toggleFull()}else if(k==='s'){bspeed.click()}
  else if(k==='j'){seek(T-10)}else if(k==='l'){seek(T+10)}
  else if(e.key==='ArrowUp'||e.key==='ArrowDown'){vol=Math.max(0,Math.min(1,vol+(e.key==='ArrowUp'?.1:-.1)));muted=vol===0;applyVolume()}
  else if(e.code==='Space'||k==='k'){setPlay(!on)}else if(e.key==='ArrowRight'){phrase(1)}else if(e.key==='ArrowLeft'){phrase(-1)}else if(e.key==='Escape'&&pl.classList.contains('pfull')){toggleFull()}else return;
  e.preventDefault();wake()});
setCC(cc);setRate(rate);applyVolume();updateFull();bplay.innerHTML=I.play;
window.__M=CHUNKS;window.__vol=()=>({vol,muted,aud:aud.applyVolume});window.__audio=()=>({ready,src:!!aud.src,t:aud.currentTime,paused:aud.paused,rate:aud.playbackRate});
window.__audioEl=aud;window.__on=()=>on;window.__scene=scene;window.__seek=seek;window.__B=B;window.__D=DURATION;window.__T=()=>T;window.__play=setPlay;
draw();
/* ---------- /player ---------- */
