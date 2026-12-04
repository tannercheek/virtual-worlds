/* Virtual Worlds portal: the overworld map.
 *
 * Reads window.VIRTUAL_WORLDS (from worlds.js) and draws a pixel archipelago:
 * every world raises its own island, so adding an entry to worlds.js adds an
 * island to the map. Nothing here needs editing to add a world.
 *
 * Layout: worlds are placed along a snaking route, three per row, in the order
 * they appear in worlds.js. A world can be pinned with `map: [x, y]`.
 * If the map gets too crowded to show at once, the camera follows the selection.
 */
(() => {
'use strict';

const CFG = window.VIRTUAL_WORLDS || {};
const RAW = Array.isArray(CFG.worlds) ? CFG.worlds : [];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- small helpers ---------- */
function hashStr(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function h2(x,y,s){let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,982451653))|0;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296}
function vnoise(x,y,s){
  const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
  const a=h2(xi,yi,s),b=h2(xi+1,yi,s),c=h2(xi,yi+1,s),d=h2(xi+1,yi+1,s);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
function fbm(x,y,s){let v=0,a=.5,f=1;for(let o=0;o<4;o++){v+=a*vnoise(x*f,y*f,s+o*17);f*=2.03;a*=.5}return v/.9375}
function hex(c){const m=/^#?([0-9a-f]{6})$/i.exec(String(c||'').trim());const n=m?parseInt(m[1],16):0xd8d3c8;return[n>>16&255,n>>8&255,n&255]}
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const lum=c=>(0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255;
const isFileEntry=e=>/\.html?$/i.test(e);

/* ---------- pixel sprites (i = ink, a = accent, g = accent glow) ----------
   Pick one per world with `icon` in worlds.js. Add your own here: any grid of
   rows, same width, '.' for empty. */
const SPRITES={
  lamp:[
    "...iiiii.",
    "...i..aaa",
    "...i...g.",
    "...i..ggg",
    "...i.....",
    "...i.....",
    "...i.....",
    "...i.....",
    "...i.....",
    "...i.....",
    "..iii....",
  ],
  palm:[
    ".aa...aa.",
    "a..a.a..a",
    "a...a...a",
    "...ii....",
    "....i....",
    "....i....",
    "...i.....",
    "...i.....",
    "...i.....",
    "....i....",
    "..iiii...",
  ],
  tower:[
    "i.i.i.i",
    "iiiiiii",
    ".iiiii.",
    ".iiaii.",
    ".iiiii.",
    ".iiiii.",
    ".iiiii.",
    ".iiaii.",
    ".iiiii.",
    ".iiiii.",
    "iiiiiii",
  ],
  beacon:[
    "...g...",
    "..gag..",
    "...a...",
    "..iii..",
    "..iii..",
    "...i...",
    "..iii..",
    "..i.i..",
    ".iiiii.",
    ".iiiii.",
    "iiiiiii",
  ],
  peak:[
    "....a....",
    "...iai...",
    "...iii...",
    "..iiiii..",
    "..ii.ii..",
    ".iii.iii.",
    ".iiiiiii.",
    "iiiiiiiii",
  ],
};
const SPRITE_ROWS=11;
const INK=hex('#d8d3c8'), DIM=hex('#6b6a63');

/* ---------- worlds ---------- */
const COLS=3, SX=7, SY=6;            // route layout spacing (map units)
const WORLDS=RAW.filter(w=>w&&w.id&&w.status!=='hidden').map((w,i)=>{
  const id=String(w.id), r=rng(hashStr(id));
  const row=Math.floor(i/COLS), c=i%COLS, col=row%2?COLS-1-c:c;
  const auto=[col*SX+(r()-.5)*2.2, row*SY+(r()-.5)*1.8];
  const pinned=Array.isArray(w.map)&&w.map.length===2&&w.map.every(Number.isFinite);
  const entry=w.entry||`worlds/${id}/`;
  return {
    ...w, id, i, entry,
    title:w.title||id,
    pos:pinned?[+w.map[0],+w.map[1]]:auto,
    status:w.status==='soon'?'soon':'open',
    accent:w.accent||'#d8d3c8',
    rgb:hex(w.accent),
    icon:SPRITES[w.icon]?w.icon:'beacon',
    checkPath:isFileEntry(entry)?entry:entry.replace(/\/?$/,'/')+'index.html',
  };
});

/* ---------- terrain: sampled once onto a grid in map units ---------- */
const R=2.5, PAD=9, PPU=10;
const BANDS=[-.42,-.1,0,.06,.36,.64];   // deep | sea | shallows | beach | low | high | peak
const PAL=['#070a0f','#0b1119','#12202f','#4b4538','#252e1e','#323a2a','#474a3e'].map(hex);
const band=h=>{let b=0;while(b<6&&h>=BANDS[b])b++;return b};
let T=null;
function buildTerrain(){
  let x0=0,y0=0,x1=0,y1=0;
  if(WORLDS.length){x0=y0=Infinity;x1=y1=-Infinity;for(const w of WORLDS){x0=Math.min(x0,w.pos[0]);x1=Math.max(x1,w.pos[0]);y0=Math.min(y0,w.pos[1]);y1=Math.max(y1,w.pos[1])}}
  x0-=PAD;y0-=PAD;x1+=PAD;y1+=PAD;
  const gw=Math.ceil((x1-x0)*PPU), gh=Math.ceil((y1-y0)*PPU);
  const H=new Float32Array(gw*gh), O=new Int16Array(gw*gh), L=new Float32Array(gw*gh);
  for(let gy=0;gy<gh;gy++){
    const wy=y0+gy/PPU;
    for(let gx=0;gx<gw;gx++){
      const wx=x0+gx/PPU;
      const qx=wx+(vnoise(wx*.4,wy*.4,7)-.5)*3.2, qy=wy+(vnoise(wx*.4,wy*.4,9)-.5)*3.2;
      let best=-9, own=-1;
      for(let k=0;k<WORLDS.length;k++){
        const p=WORLDS[k].pos, dx=qx-p[0], dy=qy-p[1], v=1-(dx*dx+dy*dy)/(R*R);
        if(v>best){best=v;own=k}
      }
      let h=best*.8+(fbm(wx*.6,wy*.6,3)-.5)*.95;
      const islet=(fbm(wx*.3+40,wy*.3-20,11)-.7)*1.8;    // a few stray islets for texture
      if(islet>h){h=islet;own=-1}
      const i=gy*gw+gx; H[i]=h; O[i]=own;
      if(own>=0&&WORLDS[own].status==='open'){        // the world's light, pooled around its landmark
        const p=WORLDS[own].pos, d=Math.hypot(wx-p[0],wy-p[1]);
        L[i]=Math.max(0,1-d/1.6)**1.6;
      }
    }
  }
  T={x0,y0,gw,gh,H,O,L};
}

/* ---------- DOM ---------- */
const $=id=>document.getElementById(id);
const mapEl=$('map'), cv=$('mapCanvas'), ctx=cv.getContext('2d'), pinsEl=$('pins'), listEl=$('list');
const root=document.documentElement;
let S=3, img=null, bandBuf=null, sel=0, follow=false;
const cam={x:0,y:0,k:18}, target={x:0,y:0,k:18};

const title=CFG.title||'Virtual Worlds';
document.title=title; $('siteTitle').textContent=title;
const soonCount=WORLDS.filter(w=>w.status==='soon').length;
$('siteSub').textContent=CFG.subtitle||'';
$('indexTitle').textContent=WORLDS.length?`All worlds (${WORLDS.length}${soonCount?`, ${soonCount} under construction`:''})`:'All worlds';

const pins=WORLDS.map(w=>{
  const pin=document.createElement('div'); pin.className='pin';
  const b=document.createElement('button');
  b.type='button'; b.className='marker'+(w.status==='soon'?' soon':''); b.tabIndex=-1;
  b.setAttribute('aria-label',w.title+(w.status==='soon'?', under construction':''));
  b.innerHTML=`<span class="hit"></span><span class="name"></span>${w.status==='soon'?'<span class="note">Under construction</span>':''}`;
  b.querySelector('.name').textContent=w.title;
  b.addEventListener('click',()=>{ if(sel===w.i) enter(w); else select(w.i,{focusMarker:true}) });
  pin.appendChild(b); pinsEl.appendChild(pin);
  return {pin,b};
});
WORLDS.forEach(w=>{
  const li=document.createElement('li'), b=document.createElement('button');
  b.type='button'; b.style.setProperty('--c',w.accent);
  b.innerHTML=`<span class="chip"></span><span class="t"></span>${w.status==='soon'?'<span class="state">Under construction</span>':''}`;
  b.querySelector('.t').textContent=w.title;
  b.addEventListener('click',()=>select(w.i));
  b.addEventListener('dblclick',()=>enter(w));
  li.appendChild(b); listEl.appendChild(li); w.listBtn=b;
});

/* ---------- camera ---------- */
function bbox(){
  if(!WORLDS.length) return {x0:-4,x1:4,y0:-4,y1:4};
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const w of WORLDS){x0=Math.min(x0,w.pos[0]);x1=Math.max(x1,w.pos[0]);y0=Math.min(y0,w.pos[1]);y1=Math.max(y1,w.pos[1])}
  return {x0:x0-3.6,x1:x1+3.6,y0:y0-3.2,y1:y1+4.4};   // extra room below for labels
}
function frameCamera(instant){
  const bw=cv.width, bh=cv.height, b=bbox();
  const kMin=bw<260?10:14, kMax=26;
  let k=Math.min(bw/(b.x1-b.x0), bh/(b.y1-b.y0), kMax);
  follow=k<kMin; if(follow) k=kMin;
  target.k=k;
  if(follow&&WORLDS[sel]){
    const p=WORLDS[sel].pos, hw=bw/2/k, hh=bh/2/k;
    target.x=Math.min(Math.max(p[0],b.x0+hw),b.x1-hw); if(b.x1-b.x0<2*hw) target.x=(b.x0+b.x1)/2;
    target.y=Math.min(Math.max(p[1],b.y0+hh),b.y1-hh); if(b.y1-b.y0<2*hh) target.y=(b.y0+b.y1)/2;
  }else{ target.x=(b.x0+b.x1)/2; target.y=(b.y0+b.y1)/2; }
  if(instant||reduceMotion) Object.assign(cam,target);
  dirty=true;
}
const toScreen=p=>[Math.round(cv.width/2+(p[0]-cam.x)*cam.k), Math.round(cv.height/2+(p[1]-cam.y)*cam.k)];

/* ---------- drawing ---------- */
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const SOON_GREY=[38,40,44];
function renderBase(){
  const bw=cv.width, bh=cv.height;
  if(!img||img.width!==bw||img.height!==bh){img=ctx.createImageData(bw,bh);bandBuf=new Int8Array(bw*bh);ownBuf=new Int16Array(bw*bh);litBuf=new Float32Array(bw*bh)}
  const d=img.data, k=cam.k;
  for(let y=0;y<bh;y++){
    const wy=cam.y+(y-bh/2)/k, gy=Math.round((wy-T.y0)*PPU);
    for(let x=0;x<bw;x++){
      const wx=cam.x+(x-bw/2)/k, gx=Math.round((wx-T.x0)*PPU), i=y*bw+x;
      let h=-1, own=-1, lit=0;
      if(gx>=0&&gy>=0&&gx<T.gw&&gy<T.gh){const j=gy*T.gw+gx;h=T.H[j];own=T.O[j];lit=T.L[j]}
      const dth=BAYER[(y&3)*4+(x&3)]/16;
      h+=(dth-.47)*.07;
      bandBuf[i]=band(h); ownBuf[i]=own;
      litBuf[i]=Math.floor(lit*4+dth)/4;             // dithered, stepped glow
    }
  }
  const gridStep=4, gridTol=.5/k;
  for(let y=0;y<bh;y++){
    const wy=cam.y+(y-bh/2)/k, onRow=Math.abs(wy/gridStep-Math.round(wy/gridStep))*gridStep<gridTol;
    for(let x=0;x<bw;x++){
      const i=y*bw+x, b=bandBuf[i], own=ownBuf[i];
      let c=PAL[b];
      if(own>=0&&b>=2){
        const w=WORLDS[own];
        c=mix(c,w.rgb,b>=3?.07:.05);
        if(w.status==='soon'&&b>=3){c=mix(c,SOON_GREY,.55); if(((x+y)&3)===0) c=mix(c,[0,0,0],.35)}
      }
      if(b>=3){
        const lo=Math.min(x>0?bandBuf[i-1]:b, x<bw-1?bandBuf[i+1]:b, y>0?bandBuf[i-bw]:b, y<bh-1?bandBuf[i+bw]:b);
        if(lo<=2) c=mix(c,INK,.28);                                  // surf line
        else if((x<bw-1&&bandBuf[i+1]<b)||(y<bh-1&&bandBuf[i+bw]<b)) c=mix(c,[0,0,0],.32); // contour
      }else if(b<=1){
        const wx=cam.x+(x-bw/2)/k, onCol=Math.abs(wx/gridStep-Math.round(wx/gridStep))*gridStep<gridTol;
        if((onRow&&(x&1)===0)||(onCol&&(y&1)===0)) c=mix(c,INK,.07); // survey grid
      }
      const lit=litBuf[i];
      if(lit>0&&own>=0) c=mix(c,WORLDS[own].rgb,lit*(b>=3?.62:.4));
      const o=i*4; d[o]=c[0]; d[o+1]=c[1]; d[o+2]=c[2]; d[o+3]=255;
    }
  }
}
let ownBuf=null, litBuf=null;

function drawSprite(w,sx,sy){
  const rows=SPRITES[w.icon], h=rows.length, wd=rows[0].length, soon=w.status==='soon';
  const ink=soon?DIM:INK, acc=soon?mix(w.rgb,SOON_GREY,.6):w.rgb;
  const ox=sx-Math.floor(wd/2), oy=sy-h+1;
  // shadow pixel row so sprites read on any terrain
  ctx.fillStyle='rgba(0,0,0,.45)'; ctx.fillRect(ox-1,sy+1,wd+2,1);
  for(let r=0;r<h;r++) for(let c=0;c<wd;c++){
    const ch=rows[r][c]; if(ch==='.') continue;
    ctx.fillStyle= ch==='i'?rgba(ink,1): ch==='a'?rgba(acc,1): rgba(acc,soon?.25:.45);
    ctx.fillRect(ox+c,oy+r,1,1);
  }
}

function drawFrame(t){
  const bw=cv.width, bh=cv.height;
  ctx.putImageData(img,0,0);
  // sea route between worlds, in list order (only drawn over water)
  ctx.fillStyle=rgba(INK,.38);
  for(let n=1;n<WORLDS.length;n++){
    const [ax,ay]=toScreen(WORLDS[n-1].pos), [bx,by]=toScreen(WORLDS[n].pos);
    const len=Math.hypot(bx-ax,by-ay), steps=Math.floor(len/4);
    for(let s=1;s<steps;s++){
      const x=Math.round(ax+(bx-ax)*s/steps), y=Math.round(ay+(by-ay)*s/steps);
      if(x>=0&&y>=0&&x<bw&&y<bh&&bandBuf[y*bw+x]<=2) ctx.fillRect(x,y,1,1);
    }
  }
  // glints on the water
  if(!reduceMotion){
    const tick=Math.floor(t*6);
    ctx.fillStyle=rgba(INK,.3);
    for(let n=0;n<Math.round(bw*bh/1400);n++){
      const x=Math.floor(h2(tick,n,5)*bw), y=Math.floor(h2(n,tick,8)*bh);
      if(bandBuf[y*bw+x]<=1){ctx.fillRect(x,y,1,1); if(n%3===0) ctx.fillRect(x+1,y,1,1)}
    }
  }
  // islands' landmarks
  WORLDS.forEach(w=>{const [x,y]=toScreen(w.pos); drawSprite(w,x,y)});
  // selection: dashed ring + bobbing caret
  const w=WORLDS[sel];
  if(w){
    const [x,y]=toScreen(w.pos), cy=y-5, rad=13, spin=reduceMotion?0:t*.6, N=30;
    ctx.fillStyle=rgba(w.status==='soon'?DIM:w.rgb,.9);
    for(let n=0;n<N;n+=2){
      const a=spin+n/N*Math.PI*2;
      ctx.fillRect(Math.round(x+Math.cos(a)*rad),Math.round(cy+Math.sin(a)*rad*.75),1,1);
    }
    const bob=reduceMotion?0:(Math.floor(t*3)%2);
    const top=y-SPRITES[w.icon].length-6-bob;
    ctx.fillStyle=rgba(INK,1);
    ctx.fillRect(x-2,top,5,1); ctx.fillRect(x-1,top+1,3,1); ctx.fillRect(x,top+2,1,1);
  }
}

function placePins(){
  WORLDS.forEach((w,n)=>{
    const [x,y]=toScreen(w.pos);
    pins[n].pin.style.transform=`translate(${x*S}px,${y*S}px)`;
    const hit=pins[n].b.querySelector('.hit');
    hit.style.width=(14*S)+'px'; hit.style.height=(SPRITE_ROWS*S+6)+'px';
    pins[n].b.style.top=(-(SPRITE_ROWS+2)*S)+'px';
  });
}

/* ---------- sizing ---------- */
function resize(){
  const r=mapEl.getBoundingClientRect();
  S=r.width<700?2:3;
  const bw=Math.max(1,Math.ceil(r.width/S)), bh=Math.max(1,Math.ceil(r.height/S));
  if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh}
  cv.style.width=bw*S+'px'; cv.style.height=bh*S+'px';
  frameCamera(true);
}

/* ---------- loop ---------- */
let dirty=true, last=performance.now(), lastTick=-1;
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(.1,(now-last)/1000); last=now;
  const moving=Math.abs(target.x-cam.x)+Math.abs(target.y-cam.y)+Math.abs(target.k-cam.k)>.002;
  if(moving){
    const f=1-Math.exp(-dt*7);
    cam.x+=(target.x-cam.x)*f; cam.y+=(target.y-cam.y)*f; cam.k+=(target.k-cam.k)*f;
    dirty=true;
  }else if(cam.x!==target.x||cam.y!==target.y||cam.k!==target.k){Object.assign(cam,target);dirty=true}
  const t=now/1000, tick=Math.floor(t*6);
  if(dirty){renderBase();placePins();}
  if(dirty||(!reduceMotion&&tick!==lastTick)){drawFrame(t);lastTick=tick;dirty=false}
}

/* ---------- selection + rail ---------- */
function resolveEntry(w){
  if(isFileEntry(w.entry)) return w.entry;
  const dir=w.entry.replace(/\/?$/,'/');
  return location.protocol==='file:'?dir+'index.html':dir;   // folders need index.html when opened from disk
}
function updateRail(){
  const w=WORLDS[sel], enterBtn=$('enter');
  if(!w){
    $('wTitle').textContent='No worlds yet';
    $('wTag').textContent='Add a world to worlds.js and its island appears on this map.';
    $('wFacts').hidden=true; enterBtn.hidden=true; return;
  }
  root.style.setProperty('--accent',w.status==='soon'?'#6b6a63':w.accent);
  root.style.setProperty('--on-accent',lum(w.rgb)>.55?'#0b0c0d':'#f4f1ea');
  $('wTitle').textContent=w.title;
  $('wTag').textContent=w.tagline||'';
  const hasProject=!!w.project;
  $('wProject').hidden=$('wProjectLabel').hidden=!hasProject;
  $('wProject').textContent=w.project||'';
  $('wFiles').textContent=`${w.entry} (${isFileEntry(w.entry)?'single file':'folder'})`;
  const warn=$('wWarn');
  if(w.status==='open'&&w.missing){warn.hidden=false;warn.textContent=`Nothing found at ${w.checkPath}. Add the world's files there, or fix this world's entry in worlds.js.`}
  else warn.hidden=true;
  if(w.status==='soon'){enterBtn.disabled=true;$('enterLabel').textContent='Under construction'}
  else{enterBtn.disabled=false;$('enterLabel').textContent=`Enter ${w.title}`}
}
function select(i,opts={}){
  if(!WORLDS.length) return;
  sel=(i+WORLDS.length)%WORLDS.length;
  const w=WORLDS[sel];
  pins.forEach((p,n)=>{p.b.setAttribute('aria-current',n===sel?'true':'false');p.b.tabIndex=n===sel?0:-1});
  WORLDS.forEach((o,n)=>o.listBtn.setAttribute('aria-current',n===sel?'true':'false'));
  updateRail();
  try{localStorage.setItem('virtual-worlds:selected',w.id)}catch(e){}
  try{history.replaceState(null,'','#'+encodeURIComponent(w.id))}catch(e){}
  if(follow) frameCamera(false);
  if(opts.focusMarker) pins[sel].b.focus({preventScroll:true});
  dirty=true;
}
function enter(w){
  if(!w||w.status!=='open') return;
  try{localStorage.setItem('virtual-worlds:selected',w.id)}catch(e){}
  const url=resolveEntry(w);
  $('veil').classList.add('on');
  setTimeout(()=>{location.href=url},reduceMotion?0:340);
}
addEventListener('pageshow',()=>$('veil').classList.remove('on'));   // coming back with the browser's back button
$('enter').addEventListener('click',()=>enter(WORLDS[sel]));

/* ---------- input ---------- */
const DIRS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
function moveDir(dx,dy){
  const from=WORLDS[sel]; if(!from) return;
  let best=-1, bestScore=Infinity;
  WORLDS.forEach((w,n)=>{
    if(n===sel) return;
    const vx=w.pos[0]-from.pos[0], vy=w.pos[1]-from.pos[1], dist=Math.hypot(vx,vy), cos=(vx*dx+vy*dy)/dist;
    if(cos<.3) return;
    const score=dist*(2.2-cos*1.2);
    if(score<bestScore){bestScore=score;best=n}
  });
  if(best>=0) select(best,{focusMarker:mapEl.contains(document.activeElement)});
}
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey) return;
  const tag=(e.target.tagName||'').toLowerCase();
  if(tag==='input'||tag==='textarea'||tag==='select') return;
  if(DIRS[e.key]){e.preventDefault();moveDir(...DIRS[e.key]);return}
  if(e.key==='Enter'&&(e.target===document.body||mapEl.contains(e.target))){
    if(e.target.classList&&e.target.classList.contains('marker')) return; // the marker's own click handles it
    e.preventDefault(); enter(WORLDS[sel]); return;
  }
  if(/^[1-9]$/.test(e.key)&&WORLDS[+e.key-1]) select(+e.key-1);
});
// clicking anywhere on an island selects that world; double-click goes in
function worldAt(e){
  const r=mapEl.getBoundingClientRect(), bx=(e.clientX-r.left)/S, by=(e.clientY-r.top)/S;
  const wx=cam.x+(bx-cv.width/2)/cam.k, wy=cam.y+(by-cv.height/2)/cam.k;
  let best=-1, bd=R*1.15;
  WORLDS.forEach((w,n)=>{const d=Math.hypot(w.pos[0]-wx,w.pos[1]-wy);if(d<bd){bd=d;best=n}});
  return best;
}
cv.style.pointerEvents='auto';
mapEl.addEventListener('click',e=>{if(e.target.closest('.marker'))return;const n=worldAt(e);if(n>=0)select(n)});
mapEl.addEventListener('dblclick',e=>{if(e.target.closest('.marker'))return;const n=worldAt(e);if(n>=0)enter(WORLDS[n])});
mapEl.addEventListener('pointermove',e=>{if(e.target.closest('.marker'))return;mapEl.style.cursor=worldAt(e)>=0?'pointer':'default'});

/* ---------- missing-file check (only when served over http/https) ---------- */
if(/^https?:$/.test(location.protocol)){
  WORLDS.filter(w=>w.status==='open').forEach(w=>{
    fetch(w.checkPath,{method:'HEAD',cache:'no-store'}).then(r=>{
      if(r.status===404){w.missing=true;if(WORLDS[sel]===w)updateRail()}
    }).catch(()=>{});
  });
}

/* ---------- start ---------- */
buildTerrain();
let start=0;
try{
  const want=decodeURIComponent(location.hash.slice(1))||localStorage.getItem('virtual-worlds:selected');
  const found=WORLDS.findIndex(w=>w.id===want);
  start=found>=0?found:Math.max(0,WORLDS.findIndex(w=>w.status==='open'));
}catch(e){}
new ResizeObserver(resize).observe(mapEl);
resize();
if(WORLDS.length) select(start); else updateRail();
frameCamera(true);
requestAnimationFrame(loop);
})();
