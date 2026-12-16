// The art-deco hotels along Ocean Drive (facades face +x at x=7).
// Moved verbatim from the prototype script (PLAN step 1.6).

import { P } from '../core/params.js';
import { mulberry } from '../core/rng.js';
import { buzz, dropout, hum, signMat } from '../materials/signs.js';
import { K, LIGHTS, light } from '../lights/registry.js';
import { DYN, MAT, TX } from './refs.js';
import { B, B6, quad } from './batch.js';
import { awning, cap, facadeHole, foot, ringTop, shell } from './footprint.js';
import { TCYAN, TMAG, TPINK, TTEAL, TVIO, WARM } from './tubes.js';
import { win } from './windows.js';

/** @typedef {import('./batch.js').Mat} Mat */
/** @typedef {import('three').Texture} Tex */
/** @typedef {{z0:number,z1:number,depth:number,floors:number,r?:number,wall:Mat,stripe:Mat,tube:Mat,awn:Mat,fn:(t:number)=>number,neonHex:string,
 *   tower?:number,towerW?:number,towerTex?:Tex,balc?:number[],entZ?:number,room?:{z:number,floor:number,hole:{z0:number,z1:number,y0:number,y1:number}}}
 *   & ({finTex?:undefined,finZ?:undefined}|{finTex:Tex,finZ:number})
 *   & ({roofTex?:undefined}|{roofTex:Tex,roofW:number,roofAsp:number})} HotelOpts
 *   a vertical fin sign needs finZ; a roof sign needs its width and aspect */

/** @param {number} x0 @param {number} x1 @param {number} y @param {number} z0 @param {number} z1 @param {Mat} [mat] */
export function railing(x0,x1,y,z0,z1,mat=MAT.rail){
  for(const h of [0.35,0.65,0.98]){B(x1-0.05,x1,y+h,y+h+0.05,z0,z1,mat,{seg:9});B(x0,x1,y+h,y+h+0.05,z0,z0+0.05,mat);B(x0,x1,y+h,y+h+0.05,z1-0.05,z1,mat)}
  for(const z of [z0,(z0+z1)/2,z1])B(x1-0.06,x1,y,y+1.03,z-0.03,z+0.03,mat);
}
/** @param {HotelOpts} o */
function hotel(o){
  const xf=7,x0=xf-o.depth,z0=o.z0,z1=o.z1,r=o.r??3.5,H=4+(o.floors-1)*3.2,PH=H+0.9,zc=(z0+z1)/2;
  const {pts,front}=foot(x0,xf,z0,z1,r,0,6), zA=z0+r, zB=z1-r, wall=o.wall, st=o.stripe, tube=o.tube;
  shell(pts,0,PH,wall,{skip:[front]}); facadeHole(xf,zA,zB,0,PH,o.room?o.room.hole:null,wall);
  shell(pts,H,PH,wall,{out:-0.25,inner:true}); ringTop(pts,PH,-0.25,0.03,MAT.trim); cap(pts,H,MAT.roof);
  for(const y of [H-1.45,H-1.0,H-0.55])shell(pts,y,y+0.2,st,{out:0.05,vseg:20});
  shell(pts,3.72,4.02,st,{out:0.06,vseg:20});
  shell(pts,PH-0.14,PH,tube,{out:0.07,vseg:9});
  for(let k=2;k<o.floors;k++){const y=4+(k-1)*3.2-0.32;B(xf,xf+0.42,y,y+0.1,zA,zB,MAT.trim,{seg:8,max:12})}
  // windows
  const skipZ=(o.balc||[]).map(z=>[z,2.6]); if(o.finZ!==undefined)skipZ.push([o.finZ,1.5]);
  const span=zB-zA-1.2,nw=Math.max(1,Math.floor(span/3)),sp=span/nw;
  for(let k=2;k<=o.floors;k++){const yb=4+(k-2)*3.2;
    for(let i=0;i<nw;i++){const z=zA+0.6+(i+0.5)*sp;if(skipZ.some(([s,w])=>Math.abs(z-s)<w))continue;win(xf,yb+1.6,z,1.5,1.7,'px')}
    for(const dx of [r+1.6,r+4.8,r+8]){if(dx>o.depth-1.5)continue;win(xf-dx,yb+1.6,z0,1.4,1.7,'nz');win(xf-dx,yb+1.6,z1,1.4,1.7,'pz')}
  }
  // balconies
  for(const bz of o.balc||[])for(let k=2;k<=o.floors;k++){const yb=4+(k-2)*3.2;
    B(xf,xf+1.8,yb-0.2,yb,bz-2.2,bz+2.2,MAT.trim,{seg:4}); railing(xf,xf+1.8,yb,bz-2.2,bz+2.2);
    if(!(o.room&&bz===o.room.z&&k===o.room.floor))win(xf,yb+1.25,bz,2.6,2.4,'px',2,1);
  }
  // vertical neon fin with the hotel name
  if(o.finTex){
    const fz=o.finZ,img=o.finTex.image,fw=1.25,fh=fw*img.height/img.width,y1=PH+3.6,y0=Math.min(4.4,y1-fh-2),fm=signMat(o.finTex,o.fn),fy=y1-1-fh/2;
    B(xf,xf+1.5,y0,y1,fz-0.25,fz+0.25,[st,st,st,st,MAT.finDark,MAT.finDark],{seg:4});
    quad(xf+0.76,fy,fz+0.27,fw,fh,'pz',fm); quad(xf+0.76,fy,fz-0.27,fw,fh,'nz',fm);
    B(xf+1.5,xf+1.58,y0,y1+0.08,fz-0.05,fz+0.05,tube); B(xf,xf+1.58,y1,y1+0.08,fz-0.05,fz+0.05,tube);
    light(LIGHTS,xf+2.6,fy,fz,18,K(o.neonHex),o.fn);
  }
  // stepped deco tower on the roof
  if(o.tower){const tz=o.finZ??zc,tw=o.towerW||3.4;
    B(xf-6,xf-0.4,H,H+3.4,tz-tw,tz+tw,B6(wall,MAT.roof));B(xf-5,xf-1.2,H+3.4,H+5.6,tz-tw*0.62,tz+tw*0.62,B6(wall,MAT.roof));
    for(const y of [H+2.6,H+3.0])B(xf-0.47,xf-0.35,y,y+0.16,tz-tw,tz+tw,st);
    if(o.towerTex){const sm=signMat(o.towerTex,o.fn),sw=tw*1.85,sh=sw*0.25;quad(xf-0.37,H+0.3+sh/2,tz,sw,sh,'px',sm);light(LIGHTS,xf+3,H+1.4,tz,16,K(o.neonHex),o.fn)}
  }
  // horizontal sign on a roof frame
  if(o.roofTex){const sw=o.roofW,sh=sw*o.roofAsp,x=xf-1.2,sm=signMat(o.roofTex,o.fn);
    for(let z=zc-sw/2+0.6;z<=zc+sw/2-0.5;z+=2.6)B(x-0.06,x+0.06,PH,PH+sh+0.4,z-0.06,z+0.06,MAT.darkMetal);
    B(x-0.08,x-0.03,PH+0.25,PH+sh+0.35,zc-sw/2,zc+sw/2,MAT.finDark);quad(x+0.02,PH+0.3+sh/2,zc,sw,sh,'px',sm);
    light(LIGHTS,xf+2,PH+1,zc,17,K(o.neonHex),o.fn);
  }
  // lobby, canopy, awnings
  const lz0=zA+0.8,lz1=zB-0.8,ez=o.entZ??o.finZ??zc;
  quad(xf+0.03,1.85,(lz0+lz1)/2,lz1-lz0,2.9,'px',DYN.lobby,{meters:true});
  for(let z=lz0;z<=lz1+0.01;z+=3)B(xf+0.02,xf+0.14,0.3,3.35,z-0.07,z+0.07,MAT.trim);
  B(xf,xf+2.8,3.35,3.55,ez-2.3,ez+2.3,[st,st,MAT.trim,MAT.canopyUnder,st,st]); B(xf+2.8,xf+2.86,3.38,3.5,ez-2.3,ez+2.3,tube);
  light(LIGHTS,xf+1.9,3.0,ez,11,WARM,()=>0.9*P.interior,{dir:[0.25,-1,0],cos:0.2});
  if(ez-2.6>lz0+1)awning(xf,3.25,lz0,ez-2.6,1.4,o.awn); if(lz1>ez+2.6+1)awning(xf,3.25,ez+2.6,lz1,1.4,o.awn);
  const jr=mulberry((o.z0*7|0)+999);
  for(let i=0;i<3;i++){const x=xf-3-jr()*(o.depth-6),z=z0+3+jr()*(z1-z0-6);B(x-0.8,x+0.8,H,H+1.1,z-0.6,z+0.6,MAT.metal)}
  return {H,PH};
}
export function buildHotels(){
  hotel({z0:-126,z1:-102,depth:18,floors:5,r:4,wall:MAT.wPeach,stripe:MAT.sTeal,tube:TCYAN,finTex:TX.nPalmetto,finZ:-114,fn:hum(11),neonHex:'#00e5ff',tower:1,awn:MAT.awnTeal});
  hotel({z0:-98,z1:-62,depth:20,floors:9,wall:MAT.wMint,stripe:MAT.sMag,tube:TPINK,finTex:TX.nCoral,finZ:-88,fn:hum(12),neonHex:'#ff2e97',tower:1,awn:MAT.awnPink,balc:[-80,-73],
    room:{z:-73,floor:7,hole:{z0:-74.5,z1:-71.5,y0:20,y1:22.6}}});
  hotel({z0:-58,z1:-34,depth:16,floors:4,wall:MAT.wLilac,stripe:MAT.sTeal,tube:TTEAL,roofTex:TX.nMoonglow,roofW:12,roofAsp:48/256,fn:buzz(13),neonHex:'#1fd1c1',awn:MAT.awnMint});
  hotel({z0:17,z1:43,depth:18,floors:6,wall:MAT.wCream,stripe:MAT.sTeal,tube:TMAG,tower:1,towerW:5.6,towerTex:TX.nSeabreeze,fn:hum(14),neonHex:'#ff6ec7',balc:[23.5,36.5],awn:MAT.awnPink});
  hotel({z0:88,z1:120,depth:20,floors:7,wall:MAT.wBlush,stripe:MAT.sViolet,tube:TVIO,finTex:TX.nOrchid,finZ:104,fn:dropout(15),neonHex:'#c86bff',tower:1,awn:MAT.awnMint,balc:[96,112]});
  // (the corner lot z 124..140 is the Last Call bar, built below)
}
