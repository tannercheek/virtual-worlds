// Batched windows: per-window tint and a seeded lit threshold.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { mulberry } from '../core/rng.js';
import { MAT, root } from './refs.js';

/* ---------------- batched windows: per-window tint + random lit threshold ---------------- */
const WB=/** @type {{pos:number[],nor:number[],uv:number[],win:number[],idx:number[]}} */ ({pos:[],nor:[],uv:[],win:[],idx:[]}), wr=mulberry(77);
const TINTS=[[1.25,0.85,0.5],[1.2,0.95,0.7],[0.6,0.85,1.3],[1.25,0.55,0.95],[0.55,1.15,1.1],[1.2,0.9,0.6]];
/** @param {number} cx @param {number} cy @param {number} cz @param {number} w @param {number} h @param {import('./batch.js').Face} face @param {number} [ur] @param {number} [vr] @param {boolean} [lit] */
export function win(cx,cy,cz,w,h,face,ur=1,vr=1,lit=true){
  const N={pz:[0,0,1],nz:[0,0,-1],px:[1,0,0],nx:[-1,0,0]}[face], Rv={pz:[1,0,0],nz:[-1,0,0],px:[0,0,-1],nx:[0,0,1]}[face];
  const b=WB.pos.length/3, t=TINTS[wr()*TINTS.length|0], rnd=lit?wr():2;
  [[-1,-1,0,0],[1,-1,ur,0],[1,1,ur,vr],[-1,1,0,vr]].forEach(([sx,sy,u,v])=>{
    WB.pos.push(cx+N[0]*0.03+Rv[0]*sx*w/2,cy+sy*h/2,cz+N[2]*0.03+Rv[2]*sx*w/2);WB.nor.push(...N);WB.uv.push(u,v);WB.win.push(...t,rnd);
  });
  WB.idx.push(b,b+1,b+2,b,b+2,b+3);
  // frame reveals and sill that stand proud of the wall (textured with the frame texels)
  const fd=0.1, Q=(/** @type {number} */ sx,/** @type {number} */ sy,/** @type {number} */ o)=>[cx+N[0]*o+Rv[0]*sx*(w/2+0.04),cy+sy*(h/2+0.04),cz+N[2]*o+Rv[2]*sx*(w/2+0.04)];
  const qw=(/** @type {number[]} */ a,/** @type {number[]} */ b2,/** @type {number[]} */ c,/** @type {number[]} */ d,/** @type {number[]} */ n)=>{const i0=WB.pos.length/3;for(const p of [a,b2,c,d]){WB.pos.push(...p);WB.nor.push(...n);WB.uv.push(0.02,0.02);WB.win.push(1,1,1,2)}
    const e1=[b2[0]-a[0],b2[1]-a[1],b2[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],cr=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
    if(cr[0]*n[0]+cr[1]*n[1]+cr[2]*n[2]>=0)WB.idx.push(i0,i0+1,i0+2,i0,i0+2,i0+3);else WB.idx.push(i0,i0+2,i0+1,i0,i0+3,i0+2)};
  qw(Q(-1,-1,0),Q(-1,1,0),Q(-1,1,fd),Q(-1,-1,fd),[Rv[0],0,Rv[2]]); qw(Q(1,-1,0),Q(1,1,0),Q(1,1,fd),Q(1,-1,fd),[-Rv[0],0,-Rv[2]]);
  qw(Q(-1,1,0),Q(1,1,0),Q(1,1,fd),Q(-1,1,fd),[0,-1,0]); qw(Q(-1.15,-1,0),Q(1.15,-1,0),Q(1.15,-1,fd*1.8),Q(-1.15,-1,fd*1.8),[0,1,0]);
}
export function flushWindows(){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(WB.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(WB.nor,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(WB.uv,2));g.setAttribute('aWin',new THREE.Float32BufferAttribute(WB.win,4));g.setIndex(WB.idx);
  root.add(new THREE.Mesh(g,MAT.windows));
}
