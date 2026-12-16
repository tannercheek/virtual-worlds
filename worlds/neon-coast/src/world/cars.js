// 80s cars (invented, no real makes).
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { D2R } from '../core/math.js';
import { P } from '../core/params.js';
import { K, LIGHTS, halo, light } from '../lights/registry.js';
import { CARMAT, DYN, MAT } from './refs.js';
import { B, put, putG, xf } from './batch.js';
import { blob } from './blobs.js';
import { proxy } from './proxies.js';
import { PAD } from './terrain.js';

// smooth normals across shallow angles, keep hard creases (PS3-style car bodies)
/** @param {THREE.BufferGeometry} g @param {number} [deg] crease angle */
function creased(g,deg=38){
  g=g.index?g.toNonIndexed():g; const p=g.attributes.position.array,out=new Float32Array(p.length),fn=/** @type {number[][]} */ ([]),map=new Map(),key=(/** @type {number} */ i)=>`${Math.round(p[i]*500)},${Math.round(p[i+1]*500)},${Math.round(p[i+2]*500)}`;
  for(let t=0;t<p.length;t+=9){const ax=p[t+3]-p[t],ay=p[t+4]-p[t+1],az=p[t+5]-p[t+2],bx=p[t+6]-p[t],by=p[t+7]-p[t+1],bz=p[t+8]-p[t+2];let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=Math.hypot(nx,ny,nz)||1;fn.push([nx/l,ny/l,nz/l]);
    for(let v=0;v<3;v++){const k=key(t+v*3);if(!map.has(k))map.set(k,[]);map.get(k).push(fn.length-1)}}
  const c=Math.cos(deg*D2R);
  for(let t=0,f=0;t<p.length;t+=9,f++)for(let v=0;v<3;v++){const me=fn[f];let sx=0,sy=0,sz=0;for(const o of map.get(key(t+v*3))){const q=fn[o];if(q[0]*me[0]+q[1]*me[1]+q[2]*me[2]>c){sx+=q[0];sy+=q[1];sz+=q[2]}}const l=Math.hypot(sx,sy,sz)||1;out[t+v*3]=sx/l;out[t+v*3+1]=sy/l;out[t+v*3+2]=sz/l}
  g.setAttribute('normal',new THREE.BufferAttribute(out,3)); return g;
}
/** @param {number[][]} pts side profile @param {number} w width @param {number} [bev] */
function extr(pts,w,bev=0.07){const s=new THREE.Shape();s.moveTo(pts[0][0],pts[0][1]);pts.slice(1).forEach(p=>s.lineTo(p[0],p[1]));s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:w-bev*2,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:3});g.translate(0,0,-(w-bev*2)/2);return creased(g)}
const CARS={
  coupe:{body:extr([[-2.2,0.3],[2.2,0.3],[2.28,0.5],[2.2,0.7],[0.7,0.84],[-1.9,0.88],[-2.22,0.8],[-2.28,0.5]],1.76),cab:extr([[0.72,0.82],[-0.25,1.22],[-1.25,1.22],[-1.92,0.86]],1.46,0.02),w:1.76},
  sedan:{body:extr([[-2.35,0.3],[2.35,0.3],[2.4,0.52],[2.35,0.8],[0.95,0.9],[-1.95,0.92],[-2.38,0.86],[-2.42,0.52]],1.8),cab:extr([[0.95,0.88],[0.25,1.4],[-1.35,1.4],[-1.85,0.9]],1.6,0.02),w:1.8},
  conv:{body:extr([[-2.25,0.3],[2.25,0.3],[2.32,0.5],[2.25,0.7],[0.6,0.84],[-2.0,0.86],[-2.27,0.8],[-2.32,0.5]],1.78),cab:null,w:1.78}
};
const WHEEL=new THREE.CylinderGeometry(0.33,0.33,0.24,22).rotateX(Math.PI/2);
/** @param {number} x @param {number} z @param {number} ry @param {string} paint a PAINTS key @param {keyof typeof CARS} type @param {number} [y] @param {boolean} [lit] headlights on (adds a light) */
function car(x,z,ry,paint,type,y=0,lit=false){
  const c=CARS[type],m=xf(x,y,z,ry),hw=c.w/2;
  put(c.body,CARMAT[paint],m); if(c.cab)put(c.cab,MAT.glassDark,m);
  else{B(-0.05,0.65,0.84,0.88,-0.75,0.75,MAT.chrome,{parent:m});const g=new THREE.PlaneGeometry(1.5,0.42);g.rotateY(Math.PI/2);g.rotateZ(0.5);g.translate(0.55,1.04,0);put(g,MAT.clearGlass,m);
    for(const s of [-0.4,0.4]){B(-0.6,0.05,0.84,0.98,s-0.3,s+0.3,MAT.seat,{parent:m});B(-0.75,-0.6,0.84,1.32,s-0.3,s+0.3,MAT.seat,{parent:m})}B(-1.7,-1.0,0.86,1.1,-0.7,0.7,MAT.seat,{parent:m})}
  for(const [sx,sz] of [[1.38,hw-0.14],[1.38,-hw+0.14],[-1.38,hw-0.14],[-1.38,-hw+0.14]])putG(WHEEL,[MAT.tire,MAT.rim,MAT.rim],m.clone().multiply(xf(sx,0.33,sz)));
  B(2.18,2.3,0.32,0.45,-hw+0.05,hw-0.05,MAT.chrome,{parent:m}); B(-2.32,-2.2,0.32,0.45,-hw+0.05,hw-0.05,MAT.chrome,{parent:m});
  for(const s of [-1,1]){B(2.2,2.29,0.52,0.64,s*0.55-0.25,s*0.55+0.25,lit?DYN.headOn:DYN.headlight,{parent:m});B(-2.31,-2.24,0.55,0.7,s*0.6-0.28,s*0.6+0.28,lit?DYN.tailOn:DYN.tail,{parent:m})}
  if(lit){const wp=(/** @type {number} */ lx,/** @type {number} */ ly,/** @type {number} */ lz)=>new THREE.Vector3(lx,ly,lz).applyMatrix4(m),hc=wp(2.45,0.62,0),f=/** @type {[number,number,number]} */ ([Math.cos(ry),-0.1,-Math.sin(ry)]);
    const hl=light(LIGHTS,hc.x,hc.y,hc.z,26,K('#fff0d0'),()=>2.4*Math.max(P.lamp,0.6),{dir:f,cos:0.86});for(const s of [-1,1]){const q=wp(2.32,0.58,s*0.55);halo(hl,q.x,q.y,q.z,1.1,0.45)}
    const tc=wp(-2.45,0.62,0),tl=light(LIGHTS,tc.x,tc.y,tc.z,4,K('#ff2030'),()=>1.2,{dir:[-f[0],-0.2,-f[2]],cos:0.2});for(const s of [-1,1]){const q=wp(-2.32,0.62,s*0.6);halo(tl,q.x,q.y,q.z,0.7,0.6)}}
  const s=Math.abs(Math.sin(ry))>0.5;blob(x,z,s?1.3:2.6,s?2.6:1.3,y);proxy(x,y+0.6,z,s?hw:2.2,0.6,s?2.2:hw);
}
export function parkCars(){
  car(13.3,-40,-Math.PI/2,'white','coupe',0.04,true); car(13.3,-76,-Math.PI/2,'pink','conv',0.04); car(24.8,2,Math.PI/2,'teal','sedan',0.04);
  car(24.8,-62,Math.PI/2,'cream','sedan',0.04); car(13.3,60,-Math.PI/2,'violet','coupe',0.04); car(24.8,104,Math.PI/2,'yellow','coupe',0.04);
  car(13.3,100,-Math.PI/2,'teal','conv',0.04); car(2.5,-9.4,Math.PI,'yellow','conv',0.04); car(2.5,3.4,Math.PI,'red','sedan',0.04);
  car(PAD.x-2,PAD.z+4.3,-Math.PI/2+0.12,'black','coupe',PAD.y+0.05,true); car(-31,-8,Math.PI/2+0.06,'white','sedan',16.0); car(-36,-2,0,'teal','coupe',6.4);
}
