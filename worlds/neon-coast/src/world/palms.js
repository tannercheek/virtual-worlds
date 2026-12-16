// Palms (batched, seeded phase, integer sway cycles).
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { lerp } from '../core/math.js';
import { mulberry } from '../core/rng.js';
import { MAT, root } from './refs.js';
import { blob } from './blobs.js';
import { proxy } from './proxies.js';
import { terrH } from './terrain.js';

/** @typedef {{pos:number[],nor:number[],uv:number[],sw:number[]}} Strip palm vertex lists (aSway = sway weight and phase) */
const PT=/** @type {Strip} */ ({pos:[],nor:[],uv:[],sw:[]}), PF=/** @type {Strip} */ ({pos:[],nor:[],uv:[],sw:[]});
/** @param {Strip} A @param {number[]} p @param {number[]} q @param {number[]} s @param {number[]} n @param {number[]} uvs @param {number[][]} sw */
function pushTri(A,p,q,s,n,uvs,sw){A.pos.push(...p,...q,...s);A.nor.push(...n,...n,...n);A.uv.push(...uvs);A.sw.push(...sw[0],...sw[1],...sw[2])}
/** @param {number} x @param {number} z @param {number} h height @param {number} seed @param {number} [y0] base height (default: the terrain) */
function palm(x,z,h,seed,y0){
  const r=mulberry(seed*7919+13); y0=y0??terrH(x,z);
  const lean=0.06+r()*0.14,la=Math.PI+(r()-.5)*2.2,ph=r()*6.283,segs=10,sides=8;
  const ring=(/** @type {number} */ s)=>{const k=Math.pow(s,1.6)*lean*h;return[x+Math.cos(la)*k,y0+s*h,z+Math.sin(la)*k]};
  for(let i=0;i<segs;i++){const s0=i/segs,s1=(i+1)/segs,c0=ring(s0),c1=ring(s1),r0=lerp(0.3,0.17,s0),r1=lerp(0.3,0.17,s1);
    for(let j=0;j<sides;j++){const a0=j/sides*Math.PI*2,a1=(j+1)/sides*Math.PI*2,am=(a0+a1)/2,n=[Math.cos(am),0,Math.sin(am)];
      const p00=[c0[0]+Math.cos(a0)*r0,c0[1],c0[2]+Math.sin(a0)*r0],p10=[c0[0]+Math.cos(a1)*r0,c0[1],c0[2]+Math.sin(a1)*r0],p01=[c1[0]+Math.cos(a0)*r1,c1[1],c1[2]+Math.sin(a0)*r1],p11=[c1[0]+Math.cos(a1)*r1,c1[1],c1[2]+Math.sin(a1)*r1];
      const w0=[s0*s0*h*0.1,ph,0,0],w1=[s1*s1*h*0.1,ph,0,0],u0=j/sides,u1=(j+1)/sides,v0=s0*h/1.6,v1=s1*h/1.6;
      pushTri(PT,p00,p01,p11,n,[u0,v0,u0,v1,u1,v1],[w0,w1,w1]);pushTri(PT,p00,p11,p10,n,[u0,v0,u1,v1,u1,v0],[w0,w1,w0]);}}
  const top=ring(1),nF=12+(r()*4|0);
  for(let f=0;f<nF;f++){const ang=f/nF*Math.PI*2+r()*0.4,L=2.8+r()*1.4,droop=0.45+r()*0.35,fp=ph+f*1.3,dx=Math.cos(ang),dz=Math.sin(ang),sx=-dz,sz=dx;
    const pt=(/** @type {number} */ t)=>{const wd=0.5*Math.sin(Math.PI*Math.min(1,t*1.1+0.05))+0.05,cy=top[1]+(0.32*t-droop*t*t)*L,cx=top[0]+dx*t*L,cz=top[2]+dz*t*L;
      return[[cx-sx*wd,cy-0.12*wd,cz-sz*wd],[cx,cy,cz],[cx+sx*wd,cy-0.12*wd,cz+sz*wd]]};
    for(let k=0;k<7;k++){const t0=k/7,t1=(k+1)/7,A=pt(t0),Bq=pt(t1),s0=[h*0.1,ph,t0,fp],s1=[h*0.1,ph,t1,fp];
      for(let c=0;c<2;c++){const p=A[c],q=A[c+1],s=Bq[c+1],o=Bq[c];
        const e1=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],e2=[s[0]-p[0],s[1]-p[1],s[2]-p[2]],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],nl=Math.hypot(...n)||1;n[0]/=nl;n[1]/=nl;n[2]/=nl;
        const v0=c*0.5,v1=(c+1)*0.5;pushTri(PF,p,q,s,n,[t0,v0,t0,v1,t1,v1],[s0,s0,s1]);pushTri(PF,p,s,o,n,[t0,v0,t1,v1,t1,v0],[s0,s1,s1]);}}}
  blob(top[0],top[2],1.8,1.8,y0,true); proxy(x,y0+0.45,z,0.33,0.45,0.33,0.8);
}
export function flushPalms(){for(const [A,mat] of /** @type {[Strip,import('three').Material][]} */ ([[PT,MAT.trunk],[PF,MAT.frond]])){const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(A.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(A.nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(A.uv,2));g.setAttribute('aSway',new THREE.Float32BufferAttribute(A.sw,4));root.add(new THREE.Mesh(g,mat))}}
export function plantPalms(){
  const pr=mulberry(9);
  for(let z=-118;z<136;z+=16)if(!(z>-4&&z<14)&&!(z>44&&z<60))palm(37+pr()*1.5,z+pr()*4,8+pr()*3,z+500);
  for(let z=-110;z<136;z+=12)if(!(z>-34&&z<-16)&&!(z>71&&z<89)&&![-116,-92,-68,-44,-8,16,40,64,94,118].some(q=>Math.abs(q-z)<3))palm(19,z,7+pr()*2.5,z+900,0.2);
  for(const [x,z] of [[44,-44],[47,-14],[42,28],[46,74],[43,96],[45,118],[41,-80],[48,-100],[40,12.5]])palm(x,z,7+pr()*4,x*13+z);
  for(let z=24;z<108;z+=14)if(Math.abs(z-60)>8)palm(-106,z,7+pr()*3,z+300,0.25);
  for(const [x,z] of [[-6,-199],[10,-201],[-30,-171],[24,-186],[-44,-190],[30,-150],[8,-150]])palm(x,z,6.5+pr()*3,x*7+z*3);
  for(const [x,z] of [[-60,-30],[-20,48],[-60,100],[-20,80]])palm(x,z,8+pr()*2,x+z*11,0);
}
