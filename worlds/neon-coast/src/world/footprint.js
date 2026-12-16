// Footprints with rounded art-deco corners, and the walls, roofs, facades and awnings built on them.
// Moved verbatim from the prototype script (PLAN step 1.6).

import { MAT } from './refs.js';
import { R, rectX, rq, tri } from './batch.js';

/* ---------------- footprints: rounded art-deco corners ---------------- */
/** @typedef {import('./batch.js').Mat} Mat */
/** @typedef {import('./batch.js').V} V */
/** @typedef {{x:number,z:number,s:boolean}} Pt a footprint point (s = smooth, part of a rounded corner) */
/** @typedef {{pts:Pt[],front:number}} Foot */
/** @typedef {{vseg?:number,out?:number,inner?:boolean,skip?:number[]}} ShellOpts skip = edge indices left open */

/** @param {number} x0 @param {number} x1 @param {number} z0 @param {number} z1 @param {number} rf front corner radius @param {number} rb back corner radius @param {number} [n] @returns {Foot} */
export function foot(x0,x1,z0,z1,rf,rb,n=10){
  const P=/** @type {Pt[]} */ ([]),h=Math.PI/2; let front=0;
  /** @type {(cx:number,cz:number,r:number,a0:number,a1:number)=>void} */
  const arc=(cx,cz,r,a0,a1)=>{if(r<=0.01){P.push({x:cx,z:cz,s:false});return}for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;P.push({x:cx+Math.cos(a)*r,z:cz+Math.sin(a)*r,s:i>0&&i<n})}};
  arc(rb>0?x0+rb:x0,rb>0?z0+rb:z0,rb,Math.PI,Math.PI*1.5);
  arc(x1-rf,z0+rf,rf,-h,0); front=P.length-1;
  arc(x1-rf,z1-rf,rf,0,h);
  arc(rb>0?x0+rb:x0,rb>0?z1-rb:z1,rb,h,Math.PI);
  return {pts:P,front};
}
/** @param {number} cx @param {number} cz @param {number} r @param {number} [n] @returns {Foot} */
export function circleFoot(cx,cz,r,n=16){return{pts:Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2;return{x:cx+Math.cos(a)*r,z:cz+Math.sin(a)*r,s:true}}),front:-1}}
/** @param {Pt[]} pts @returns {number[][]} */
function edgeN(pts){const n=pts.length;let cx=0,cz=0;pts.forEach(p=>{cx+=p.x;cz+=p.z});cx/=n;cz/=n;
  return pts.map((a,i)=>{const b=pts[(i+1)%n];const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1;let nx=dz/L,nz=-dx/L;if(((a.x+b.x)/2-cx)*nx+((a.z+b.z)/2-cz)*nz<0){nx=-nx;nz=-nz}return[nx,nz,L]})}
/** @param {Pt[]} pts @param {number[][]} en */
function miters(pts,en){const n=pts.length;return pts.map((_p,i)=>{const a=en[(i-1+n)%n],b=en[i],d=Math.max(0.2,1+a[0]*b[0]+a[1]*b[1]);return[(a[0]+b[0])/d,(a[1]+b[1])/d]})}
/** @type {(a:number[],b:number[])=>number[]} */
const n2=(a,b)=>{const x=a[0]+b[0],z=a[1]+b[1],l=Math.hypot(x,z)||1;return[x/l,z/l]};
/** @param {Pt[]} pts @param {number} y0 @param {number} y1 @param {Mat} mat @param {ShellOpts} [o] */
export function shell(pts,y0,y1,mat,o={}){
  const r=R(mat),n=pts.length,en=edgeN(pts),mt=miters(pts,en),rows=Math.max(1,Math.ceil((y1-y0)/(o.vseg||3.2))),out=o.out||0,sg=o.inner?-1:1,skip=o.skip||[];
  let u=0;
  for(let e=0;e<n;e++){
    const L=en[e][2];if(skip.includes(e)){u+=L;continue}
    const j=(e+1)%n,a=pts[e],b=pts[j];
    const na=a.s?n2(en[(e-1+n)%n],en[e]):en[e], nb=b.s?n2(en[e],en[j]):en[e];
    const A=[a.x+mt[e][0]*out,a.z+mt[e][1]*out],Bv=[b.x+mt[j][0]*out,b.z+mt[j][1]*out];
    const NA=[na[0]*sg,0,na[1]*sg],NB=[nb[0]*sg,0,nb[1]*sg];
    for(let k=0;k<rows;k++){const ya=y0+(y1-y0)*k/rows,yb=y0+(y1-y0)*(k+1)/rows;
      rq(r,[A[0],ya,A[1]],[Bv[0],ya,Bv[1]],[Bv[0],yb,Bv[1]],[A[0],yb,A[1]],[en[e][0]*sg,0,en[e][1]*sg],[u,ya],[u+L,ya],[u+L,yb],[u,yb],[NA,NB,NB,NA])}
    u+=L;
  }
}
/** @param {Pt[]} pts @param {number} y @param {Mat} mat @param {boolean} [down] */
export function cap(pts,y,mat,down){const r=R(mat),n=pts.length;let cx=0,cz=0;pts.forEach(p=>{cx+=p.x;cz+=p.z});cx/=n;cz/=n;const N=[0,down?-1:1,0];
  for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];tri(r,[cx,y,cz],[a.x,y,a.z],[b.x,y,b.z],N,N,N,[cx,cz],[a.x,a.z],[b.x,b.z],N)}}
/** @param {Pt[]} pts @param {number} y @param {number} a @param {number} b @param {Mat} mat */
export function ringTop(pts,y,a,b,mat){const r=R(mat),n=pts.length,mt=miters(pts,edgeN(pts));
  for(let i=0;i<n;i++){const j=(i+1)%n,p=pts[i],q=pts[j];rq(r,[p.x+mt[i][0]*a,y,p.z+mt[i][1]*a],[q.x+mt[j][0]*a,y,q.z+mt[j][1]*a],[q.x+mt[j][0]*b,y,q.z+mt[j][1]*b],[p.x+mt[i][0]*b,y,p.z+mt[i][1]*b],[0,1,0])}}
// solid footprint block: walls + roof
/** @param {Pt[]} pts @param {number} y0 @param {number} y1 @param {Mat} wall @param {Mat|null} [roof] @param {ShellOpts} [o] */
export function block(pts,y0,y1,wall,roof,o={}){shell(pts,y0,y1,wall,o);cap(pts,y1,roof||MAT.roof)}
// facade (facing +x at x) with one rectangular opening
/** @param {number} x @param {number} zA @param {number} zB @param {number} y0 @param {number} y1 @param {{z0:number,z1:number,y0:number,y1:number}|null|undefined} h the opening (none = a solid facade) @param {Mat} mat */
export function facadeHole(x,zA,zB,y0,y1,h,mat){
  if(!h){rectX(x,zA,zB,y0,y1,'px',mat);return}
  if(h.y0>y0)rectX(x,zA,zB,y0,h.y0,'px',mat); rectX(x,zA,zB,h.y1,y1,'px',mat);
  rectX(x,zA,h.z0,h.y0,h.y1,'px',mat); rectX(x,h.z1,zB,h.y0,h.y1,'px',mat);
}
// sloped striped awning on a facade facing dir (+1 = +x, -1 = -x)
/** @param {number} x @param {number} y @param {number} z0 @param {number} z1 @param {number} depth @param {Mat} mat @param {number} [dir] @param {number} [drop] */
export function awning(x,y,z0,z1,depth,mat,dir=1,drop=0.7){
  const r=R(mat),xo=x+dir*depth,N=[dir*drop,depth,0],sl=Math.hypot(depth,drop);
  rq(r,[x,y,z0],[x,y,z1],[xo,y-drop,z1],[xo,y-drop,z0],N,[z0,sl],[z1,sl],[z1,0],[z0,0]);
  rq(r,[xo,y-drop,z0],[xo,y-drop,z1],[xo,y-drop-0.35,z1],[xo,y-drop-0.35,z0],[dir,0,0],[z0,0.35],[z1,0.35],[z1,0],[z0,0]);
}
