import * as THREE from 'three';
import { hash1 } from '../core/rng.js';
import { RNG, PB, cv } from './pixels.js';
import { FONT, neonRow, neonV, neonH } from './neon.js';
import { nrm } from './normals.js';

/**
 * Every procedural texture, keyed by name. Run once, in this order (they share RNG).
 * @returns {Record<string, THREE.DataTexture>}
 */
export function makeTextures(){
  const r=RNG, /** @type {Record<string, THREE.DataTexture>} */ T={}; let p;
  p=new PB(4,4);p.fill([255,255,255],0);T.white=p.tex();
  // asphalt (1024): fine aggregate, stones, cracks, patches, oil stains
  {const K=4,S=256*K;p=new PB(S,S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const n=(r()-.5)*14+Math.sin((x*0.05+y*0.031)/K)*3;p.px(x,y,[60+n,54+n,72+n])}
  for(let k=0;k<5000*K*K;k++)p.px(r()*S,r()*S,r()<.5?[92,86,104]:[40,36,50]);
  for(let k=0;k<2600;k++){const c=r()<.5?[98,92,110]:[44,40,54];p.circ(r()*S|0,r()*S|0,1+(r()*K*0.7|0),c)}
  for(let k=0;k<12;k++){let x=r()*S|0,y=r()*S|0;for(let s=0;s<160*K;s++){p.px(x,y,[32,28,40]);if(r()<.35)p.px(x+1,y,[38,34,46]);x+=(r()*3|0)-1;y+=(r()*3|0)-1}}
  for(let k=0;k<6;k++){const x=r()*220*K|0,y=r()*220*K|0,w=(20+r()*40)*K|0,h=(14+r()*30)*K|0;for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)p.add(i,j,-7)}
  for(let k=0;k<6;k++)p.blot(r()*S|0,r()*S|0,(4+r()*10)*K|0,-9);
  T.asphalt=p.tex();}
  // sidewalk slabs (512)
  {const K=2,S=256*K;p=new PB(S,S);p.fill([178,164,164],9);
  for(let i=0;i<S;i++)for(let k=0;k<2*K;k++)for(const o of [0,128*K]){p.px(i,o+k,[126,114,118]);p.px(o+k,i,[126,114,118])}
  for(let k=0;k<14;k++)p.blot(r()*S|0,r()*S|0,(5+r()*12)*K|0,-8);
  for(let k=0;k<1400*K*K;k++)p.px(r()*S,r()*S,r()<.5?[196,184,182]:[150,138,140]);T.walk=p.tex();}
  // plaza pavers
  p=new PB(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const t=((x>>6)+(y>>6))%2,n=(r()-.5)*10,g=(x%64<2||y%64<2);p.px(x,y,g?[108,100,110]:t?[152+n,144+n,154+n]:[138+n,130+n,140+n])}T.pave=p.tex();
  // sand ripples (1024)
  {const K=4,S=256*K;p=new PB(S,S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const rip=Math.sin(x*0.21/K+Math.sin(y*0.055/K)*2.2)*6+Math.sin((x*0.7+y*0.3)/K)*2,n=(r()-.5)*16;p.px(x,y,[212+rip+n,188+rip+n,150+rip*0.6+n])}
  for(let k=0;k<2200*K*K;k++)p.px(r()*S,r()*S,r()<.5?[236,218,184]:[170,146,112]);T.sand=p.tex();}
  p=new PB(256,256);p.fill([60,88,54],18);for(let k=0;k<6000;k++){const x=r()*256|0,y=r()*256|0,c=r()<.6?[84,120,68]:[40,62,40];p.px(x,y,c);p.px(x,y+1,c)}T.grass=p.tex();
  // stucco, tinted per building (512)
  {const K=2,S=256*K;p=new PB(S,S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const n=(r()-.5)*10+Math.sin(x*0.9/K)*Math.sin(y*1.3/K)*2;p.px(x,y,[236+n,232+n,226+n])}
  for(let k=0;k<20;k++){const x=r()*S|0,w=(2+r()*8)*K|0,l=(20+r()*110)*K|0;for(let y=0;y<l;y++)for(let i=0;i<w;i++)p.add(x+i,S-1-y,-(12*(1-y/l)))}
  for(let k=0;k<2500*K*K;k++)p.px(r()*S,r()*S,r()<.5?[222,218,212]:[246,242,238]);T.stucco=p.tex();}
  // boardwalk planks (1024): narrow boards, grain, seams, nails
  {const K=4,S=256*K,BW=12*K,sw=Math.max(1,K>>1);p=new PB(S,S);for(let y=0;y<S;y++){const row=(y/BW)|0,yr=y%BW,base=(hash1(7,row)-.5)*26,gs=hash1(8,row)*40;for(let x=0;x<S;x++){const q=(x+row*53*K)%(128*K),seam=yr<sw||q<sw,
    g=Math.sin(x*0.25/K+row*1.7+Math.sin(x*0.05/K)*2)*5+Math.sin(yr*1.1/K*3+gs+Math.sin(x*0.013/K+gs)*2.5)*3,n=(r()-.5)*8,nail=(Math.abs(q-4*K)<sw||Math.abs(q-124*K)<sw)&&Math.abs(yr-6*K)<sw;
    p.px(x,y,seam?[54,40,34]:nail?[70,64,60]:[150+base+g+n,114+base*0.8+g+n,86+base*0.6+g+n])}}T.planks=p.tex();}
  p=new PB(64,128);for(let y=0;y<128;y++){const ring=y%10<2?-30:y%10<4?-12:0;for(let x=0;x<64;x++){const n=(r()-.5)*14;p.px(x,y,[128+ring+n,104+ring+n,82+ring*0.8+n])}}T.trunk=p.tex();
  p=new PB(128,32);
  for(let x=2;x<128;x++){const t=x/128,half=Math.sin(Math.PI*Math.min(1,t*1.15))*14+1;p.px(x,15,[74,96,50]);p.px(x,16,[74,96,50]);
    if(x%3===0)for(const sd of [-1,1]){const len=half|0;for(let k=1;k<=len;k++){const yy=16+sd*k,xx=x+Math.round(k*0.55);if(xx<128){const g=(r()-.5)*16;p.px(xx,yy,[54+g-k*0.8,98+g-k,52+g*0.5],255)}}}}
  T.frond=p.tex();
  p=new PB(32,32);p.fill([150,154,162],8);T.metal=p.tex();
  p=new PB(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const fr=x<3||x>60||y<3||y>60||(x>30&&x<34)||(y>38&&y<41);
    if(fr)p.px(x,y,[226,220,210],255);else{const bl=y>41?((y%4<2)?150:215):(190+((x*7+y*3)%11));p.px(x,y,[bl,bl,bl],128)}}T.window=p.tex();
  p=new PB(64,64);p.fill([116,108,118],26);T.gravel=p.tex();
  p=new PB(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const d=Math.abs(((x+16)%64)-32)+Math.abs(((y+16)%64)-32),n=(r()-.5)*10,f=((x*3+y*5)%7===0)?-8:0;p.px(x,y,(d===20||d===21)?[220,120,150]:(d===12||d<6)?[232,196,140]:[36+n+f,104+n+f,108+n+f])}T.carpet=p.tex();
  p=new PB(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const m=x%16,n=(r()-.5)*5;p.px(x,y,m===0?[214,180,120]:m<8?[244+n,198+n,204+n]:[250+n,214+n,216+n])}T.paper=p.tex();
  p=new PB(32,32);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const w=((x>>2)+(y>>2))%2,s=w?(y%4):(x%4),v=(s===0?-30:0)+(r()-.5)*10;p.px(x,y,[196+v,156+v,100+v*0.8])}T.rattan=p.tex();
  p=new PB(32,32);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const c=((x>>4)+(y>>4))%2,n=(r()-.5)*8;p.px(x,y,c?[26+n,24+n,32+n]:[150+n,146+n,158+n])}T.checker=p.tex();
  const LG=[[159,227,201],[255,150,190],[255,209,102],[245,240,232],[31,209,193]];
  p=new PB(32,64);for(let y=0;y<64;y++)for(let x=0;x<32;x++){const c=LG[(y>>3)%5],n=(r()-.5)*8;p.px(x,y,[c[0]+n,c[1]+n,c[2]+n])}T.lgStripes=p.tex();
  const aw=(/** @type {number[]} */ c)=>{const q=new PB(64,32);for(let y=0;y<32;y++)for(let x=0;x<64;x++){const s=(x>>3)%2,n=(r()-.5)*8;q.px(x,y,s?[c[0]+n,c[1]+n,c[2]+n]:[244+n,240+n,236+n])}return q.tex()};
  T.awnPink=aw([255,90,160]);T.awnTeal=aw([31,190,180]);T.awnMint=aw([120,210,170]);
  p=new PB(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const d=Math.hypot(x-31.5,y-31.5)/31.5,a=Math.max(0,1-d);p.px(x,y,[0,0,0],Math.round(255*a*a*(3-2*a)))}T.blob=p.tex();
  p=new PB(128,128);for(let k=0;k<260;k++){const x=r()*128|0,y=r()*128|0,s=r()<.7?1:2;p.circ(x,y,s-1,[235,240,245],200)}
  for(let k=0;k<26;k++){const x=r()*128|0,y=r()*128|0,l=6+r()*14|0;for(let j=0;j<l;j++)p.px(x,y-j,[220,226,232],120)}T.drops=p.tex();
  p=new PB(64,64);for(let k=0;k<90;k++){const a=r()*Math.PI*2,d=Math.sqrt(r());const cx=32+Math.cos(a)*d*24,cy=30+Math.sin(a)*d*24,v=r()*18;p.circ(cx|0,cy|0,2+r()*5|0,[40+v,66+v,40+v*.6])}T.foliage=p.tex();
  p=new PB(32,64);p.fill([230,226,220],6);p.rect(3,3,26,58,[60,150,150],8);p.rect(6,34,20,24,[50,130,130],6);p.rect(6,6,20,24,[50,130,130],6);p.rect(24,30,3,3,[220,200,120],0);T.door=p.tex();
  p=new PB(64,32);for(let y=0;y<32;y++)for(let x=0;x<64;x++){const g=y/32;p.px(x,y,[255*(0.75+0.2*g),190*(0.7+0.3*g),130*(0.6+0.3*g)])}
  for(let i=0;i<4;i++){const x=6+i*16;p.rect(x,2,5,10,[90,140,90],10);p.rect(x+1,0,3,3,[140,90,70],0)}p.rect(22,0,20,8,[150,100,80],6);p.rect(0,30,64,2,[255,250,220],0);T.lobby=p.tex();
  p=new PB(64,32);p.fill([40,60,70],6);p.rect(2,2,22,28,[150,240,255],10);for(let i=0;i<4;i++)p.rect(4,5+i*6,18,1,[90,160,180]);p.rect(28,4,34,3,[220,160,120],8);p.rect(28,14,34,3,[220,160,120],8);
  for(let i=0;i<8;i++)p.rect(30+i*4,8,3,5,[[255,90,160],[255,210,100],[120,230,200]][i%3],10);p.rect(0,30,64,2,[255,245,230],0);T.kioskIn=p.tex();
  p=new PB(64,64);p.fill([150,150,156],12);for(let k=0;k<10;k++)p.blot(r()*64|0,r()*64|0,3+r()*6|0,-14);T.conc=p.tex();
  p=new PB(32,32);for(let x=0;x<32;x++){const v=x%4<2?110:80;for(let y=0;y<32;y++)p.px(x,y,[v+(r()-.5)*6,v+2,v+6])}T.shutter=p.tex();
  // dark wood paneling, 80s bedspread, bathroom tile
  p=new PB(128,128);for(let x=0;x<128;x++){const b=(x/16)|0,base=(hash1(9,b)-.5)*24,groove=x%16<2;for(let y=0;y<128;y++){const g=Math.sin(y*0.12+b*2.1+Math.sin(y*0.031+b)*3)*7,n=(r()-.5)*6;p.px(x,y,groove?[34,20,14]:[104+base+g+n,62+base*0.6+g*0.6+n,38+base*0.4+g*0.4+n])}}T.panel=p.tex();
  p=new PB(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const tri=(x%32)>(y%32),band=((x+y)>>4)%3,n=(r()-.5)*8;const c=tri?[[38,120,128],[220,90,140],[60,70,140]][band]:[[230,200,170],[70,170,170],[200,110,170]][(band+1)%3];p.px(x,y,[c[0]+n,c[1]+n,c[2]+n])}T.spread=p.tex();
  p=new PB(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const g=(x%16===0||y%16===0),n=(r()-.5)*6;p.px(x,y,g?[180,184,186]:[232+n,236+n,236+n])}T.tile=p.tex();
  T.blob.userData.keep=true;
  // alloy wheel cap: disc, five spokes, tyre ring outside
  T.rim=cv(64,64,g=>{g.fillStyle='#16161a';g.fillRect(0,0,64,64);g.fillStyle='#2a2a30';g.beginPath();g.arc(32,32,31,0,7);g.fill();g.fillStyle='#9ca0a8';g.beginPath();g.arc(32,32,21,0,7);g.fill();g.fillStyle='#1c1c22';
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;g.beginPath();g.moveTo(32+Math.cos(a)*7,32+Math.sin(a)*7);g.lineTo(32+Math.cos(a+0.42)*19,32+Math.sin(a+0.42)*19);g.lineTo(32+Math.cos(a+0.85)*19,32+Math.sin(a+0.85)*19);g.lineTo(32+Math.cos(a+0.6)*7,32+Math.sin(a+0.6)*7);g.fill()}
    g.fillStyle='#c8ccd4';g.beginPath();g.arc(32,32,5,0,7);g.fill()});
  // back-bar shelves of backlit bottles, a jukebox front
  T.bottles=cv(256,128,g=>{g.fillStyle='#120c10';g.fillRect(0,0,256,128);const gl=g.createLinearGradient(0,0,0,128);gl.addColorStop(0,'rgba(255,150,200,0.35)');gl.addColorStop(1,'rgba(255,190,120,0.18)');g.fillStyle=gl;g.fillRect(0,0,256,128);
    const cols=['#ffb347','#7ddc8a','#5fb0ff','#f0f0f0','#ff6a7a','#c89b5a'];
    for(let s=0;s<3;s++){const by=40+s*42;g.fillStyle='#3a2418';g.fillRect(0,by,256,4);for(let i=0;i<26;i++){const x=6+i*9.6+(hash1(s,i)-.5)*3,h=18+hash1(s+5,i)*14,w=5+hash1(s+9,i)*2;g.fillStyle=cols[(hash1(s+2,i)*6)|0];g.globalAlpha=0.85;g.fillRect(x,by-h,w,h);g.fillRect(x+w*0.3,by-h-6,w*0.4,6);g.globalAlpha=1;g.fillStyle='rgba(255,255,255,0.5)';g.fillRect(x+1,by-h+2,1,h-4)}}});
  T.juke=cv(64,96,g=>{const gr=g.createLinearGradient(0,0,64,0);['#ff2e97','#ffd166','#00e5ff','#c86bff'].forEach((c,i)=>gr.addColorStop(i/3,c));g.fillStyle='#1a1020';g.fillRect(0,0,64,96);g.fillStyle=gr;g.beginPath();g.moveTo(4,96);g.lineTo(4,30);g.arc(32,30,28,Math.PI,0);g.lineTo(60,96);g.closePath();g.fill();
    g.fillStyle='#24142e';g.beginPath();g.moveTo(10,96);g.lineTo(10,32);g.arc(32,32,22,Math.PI,0);g.lineTo(54,96);g.closePath();g.fill();g.fillStyle='#ffe8c0';g.fillRect(16,40,32,20);g.fillStyle='#ff6ec7';for(let i=0;i<4;i++)g.fillRect(18,64+i*7,28,3)});
  // canvas-drawn signs (all invented names)
  T.nLastCall=neonH('LAST CALL','#ff6ec7','#ffe3f4',{w:256,h:48,size:36});
  T.nCocktails=neonH('Cocktails','#00e5ff','#d6fbff',{w:256,h:64,font:"italic bold 44px Georgia, 'DejaVu Serif', serif"});
  T.nPalmetto=neonV('PALMETTO','#00e5ff','#d6fbff');
  T.nCoral=neonV('THE CORAL','#ff2e97','#ffd6ec',{h:288});
  T.nOrchid=neonV('ORCHID','#c86bff','#f3dcff',{h:192});
  T.nPark=neonV('PARK','#3d8bff','#d8e8ff',{h:128,size:24});
  T.nMoonglow=neonH('MOONGLOW','#1fd1c1','#d4fff9',{w:256,h:48,size:38,dead:[6]});
  T.nSeabreeze=neonH('Seabreeze','#ff6ec7','#ffe3f4',{w:256,h:64,font:"italic bold 46px Georgia, 'DejaVu Serif', serif"});
  T.nCafe=neonH('ALL NIGHT CAFE','#ff8a3d','#ffe2c4',{w:256,h:32,size:24,lw:3});
  T.nVacancy=neonH('VACANCY','#ff3b5c','#ffd0da',{w:128,h:24,size:19,lw:3});
  T.nArcade=cv(256,64,g=>{neonRow(g,'HI-SCORE',128,22,'#00e5ff','#d6fbff',4,`bold 34px ${FONT}`);neonRow(g,'ARCADE',128,50,'#ff2e97','#ffd6ec',3,`bold 18px ${FONT}`)},true);
  T.nCoco=cv(192,48,g=>{neonRow(g,'COCO SHACK',96,17,'#ff6ec7','#ffe3f4',3,`bold 24px ${FONT}`);neonRow(g,'COLD DRINKS',96,38,'#00e5ff','#d6fbff',2,`bold 13px ${FONT}`)},true);
  T.nPlay=cv(256,64,g=>{g.lineJoin='round';g.lineWidth=4;g.strokeStyle='#ff2e97';g.beginPath();g.moveTo(14,10);g.lineTo(40,30);g.lineTo(26,34);g.lineTo(52,56);g.stroke();
    g.lineWidth=1.5;g.strokeStyle='#ffd6ec';g.stroke();neonRow(g,'PLAY',150,32,'#00e5ff','#d6fbff',4,`bold 44px ${FONT}`);
    g.strokeStyle='#ffd166';g.lineWidth=3;for(const [x,y] of [[232,14],[244,48],[70,50]]){g.beginPath();g.moveTo(x-6,y);g.lineTo(x+6,y);g.moveTo(x,y-6);g.lineTo(x,y+6);g.stroke()}},true);
  T.motel=cv(128,112,g=>{const gr=g.createLinearGradient(0,0,0,112);gr.addColorStop(0,'#123a44');gr.addColorStop(1,'#0a1c26');g.fillStyle=gr;g.fillRect(0,0,128,112);
    g.strokeStyle='#f3e9d2';g.lineWidth=3;g.strokeRect(2,2,124,108);
    for(let i=0;i<14;i++){const y=14+i*2.2,cut=i>6&&i%2===1;if(cut)continue;const hw=Math.sqrt(Math.max(0,196-(y-28)**2));g.fillStyle=i<5?'#ffd166':i<9?'#ff8a3d':'#ff2e97';g.fillRect(64-hw,y,hw*2,2.2)}
    neonRow(g,'SUNSET',64,58,'#ffb347','#fff0cc',4,`bold 30px ${FONT}`);neonRow(g,'MOTOR INN',64,88,'#ff6ec7','#ffe3f4',3,`bold 20px ${FONT}`)});
  T.billboard=cv(1024,64,g=>{g.fillStyle='#120a1a';g.fillRect(0,0,1024,64);g.font=`bold 40px ${FONT}`;g.textBaseline='middle';
    const parts=[['NEON COAST','#ffd166'],['★','#ff2e97'],['OPEN ALL NIGHT','#00e5ff'],['★','#ff2e97'],['SUNSET RADIO 99.1','#ff8a3d'],['★','#ff2e97']];
    let x=16;for(const [s,c] of parts){g.fillStyle=c;g.fillText(s,x,34);x+=g.measureText(s).width+26}
    g.fillStyle='rgba(0,0,0,0.35)';for(let y=0;y<64;y+=3)g.fillRect(0,y,1024,1)});
  T.marquee=cv(128,128,g=>{const t=[['STAR RUN','#ff2e97','#ffd166'],['PRISM','#00e5ff','#3a0ca3'],['COMET','#ffd166','#ff2e97'],['NIGHT GRID','#1fd1c1','#14082e']];
    t.forEach(([s,a,b],i)=>{const y=i*32,gr=g.createLinearGradient(0,y,128,y+32);gr.addColorStop(0,b);gr.addColorStop(1,'#14082e');g.fillStyle=gr;g.fillRect(0,y,128,32);g.fillStyle=a;g.font=`bold 17px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(s,64,y+16)})});
  T.ad=cv(64,96,g=>{const gr=g.createLinearGradient(0,0,0,96);gr.addColorStop(0,'#2b1055');gr.addColorStop(0.55,'#ff2e97');gr.addColorStop(1,'#ff8a3d');g.fillStyle=gr;g.fillRect(0,0,64,96);
    g.fillStyle='#ffd166';g.beginPath();g.arc(32,62,16,0,7);g.fill();g.fillStyle='#ff2e97';for(let i=0;i<4;i++)g.fillRect(14,64+i*4,36,1+i*0.6);
    g.fillStyle='#fff';g.font=`bold 11px ${FONT}`;g.textAlign='center';g.fillText('SUNSET',32,16);g.fillText('RADIO',32,28);g.fillStyle='#00e5ff';g.font=`bold 14px ${FONT}`;g.fillText('99.1 FM',32,90)});
  T.art=cv(64,40,g=>{const gr=g.createLinearGradient(0,0,0,40);gr.addColorStop(0,'#c9a7eb');gr.addColorStop(1,'#ffc4a3');g.fillStyle=gr;g.fillRect(0,0,64,40);g.fillStyle='#ff6ec7';g.beginPath();g.arc(40,26,10,0,7);g.fill();
    g.fillStyle='#1fd1c1';g.fillRect(0,30,64,10);g.strokeStyle='#2a1a3a';g.lineWidth=2;g.beginPath();g.moveTo(14,40);g.quadraticCurveTo(16,22,20,14);g.stroke();
    for(const a of [-1.2,-0.5,0.3,1.0]){g.beginPath();g.moveTo(20,14);g.lineTo(20+Math.cos(a)*10,14+Math.sin(a)*6+3);g.stroke()}g.strokeStyle='#f3e9d2';g.lineWidth=3;g.strokeRect(1,1,62,38)});
  T.scenic=cv(96,32,g=>{g.fillStyle='#5a3a2a';g.fillRect(0,0,96,32);g.strokeStyle='#e8dcc0';g.lineWidth=2;g.strokeRect(3,3,90,26);g.fillStyle='#f3e9d2';g.font=`bold 14px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('SCENIC VIEW',48,17)});
  // normal maps derived from each surface's own pattern (alpha keeps the height, used for puddles)
  for(const [k,st] of /** @type {[string, number][]} */ ([['asphalt',3],['walk',2.5],['pave',2.5],['sand',3],['grass',2],['stucco',1.6],['planks',3],['trunk',3],['gravel',3],['carpet',1.2],['rattan',3],['spread',0.8],['panel',2.5],['tile',2.5],['conc',2],['shutter',2]]))T[k].userData.nrm=nrm(T[k],st);
  {const S=256,hp=new PB(S,S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const v=128+(r()-.5)*120;hp.px(x,y,[v,v,v])}T.detailN=nrm({image:{width:S,height:S,data:hp.d}},2.2,2)}
  {const f=new Uint8Array(16*4);for(let i=0;i<16;i++)f.set([128,128,255,128],i*4);T.flatN=new THREE.DataTexture(f,4,4,THREE.RGBAFormat);T.flatN.wrapS=T.flatN.wrapT=THREE.RepeatWrapping;T.flatN.needsUpdate=true}
  return T;
}
