// Static geometry batching: every static piece is baked into one buffer per material (one draw call each).
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { root } from './refs.js';

/** @typedef {THREE.Material} Mat */
/** @typedef {number[]} V a 2- or 3-component vector */
/** @typedef {{pos:number[],nor:number[],uv:number[],tw:number[]}} Raw one material's vertex lists */
/** @typedef {{seg?:number,max?:number,ry?:number,rx?:number,rz?:number,parent?:THREE.Matrix4}} BoxOpts */
/** @typedef {'pz'|'nz'|'px'|'nx'} Face the axis a quad faces */
/** @typedef {Mat|(Mat|null)[]} BoxMat one material, or one per face [px,nx,py,ny,pz,nz] (null skips a face) */

/** @type {Map<Mat, Raw>} */
const RAW=new Map();
/** @param {Mat} mat @returns {Raw} */
export function R(mat){let r=RAW.get(mat);if(!r)RAW.set(mat,r={pos:[],nor:[],uv:[],tw:[]});return r}
/** @param {THREE.BufferGeometry} g @param {Mat|null|undefined} mat @param {THREE.Matrix4} [m] */
export function put(g,mat,m){
  if(!mat)return; const q=g.index?g.toNonIndexed():g.clone(); if(m)q.applyMatrix4(m);
  const r=R(mat),c=q.attributes.position.count,p=q.attributes.position.array,n=q.attributes.normal.array,u=q.attributes.uv?q.attributes.uv.array:null;
  for(let i=0;i<c*3;i++){r.pos.push(p[i]);r.nor.push(n[i])}
  for(let i=0;i<c*2;i++)r.uv.push(u?u[i]:0);
}
/** @param {{pos:number[],nor:number[],uv:number[]}} r @param {V} p @param {V} q @param {V} s @param {V} np @param {V} nq @param {V} ns @param {V} tp @param {V} tq @param {V} ts @param {V} N */
export function tri(r,p,q,s,np,nq,ns,tp,tq,ts,N){
  const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=s[0]-p[0],vy=s[1]-p[1],vz=s[2]-p[2];
  if((uy*vz-uz*vy)*N[0]+(uz*vx-ux*vz)*N[1]+(ux*vy-uy*vx)*N[2]<0){[q,s]=[s,q];[nq,ns]=[ns,nq];[tq,ts]=[ts,tq]}
  r.pos.push(p[0],p[1],p[2],q[0],q[1],q[2],s[0],s[1],s[2]);r.nor.push(...np,...nq,...ns);r.uv.push(tp[0],tp[1],tq[0],tq[1],ts[0],ts[1]);
}
/** @param {Raw} r @param {V} a @param {V} b @param {V} c @param {V} d @param {V} N @param {V} [ta] @param {V} [tb] @param {V} [tc] @param {V} [td] @param {V[]} [vn] */
export function rq(r,a,b,c,d,N,ta,tb,tc,td,vn){
  const n4=vn||[N,N,N,N],U=(/** @type {V} */ v)=>[v[0],v[2]];
  tri(r,a,b,c,n4[0],n4[1],n4[2],ta||U(a),tb||U(b),tc||U(c),N);
  tri(r,a,c,d,n4[0],n4[2],n4[3],ta||U(a),tc||U(c),td||U(d),N);
}
export function flushStatic(){
  for(const [mat,r] of RAW){
    if(!r.pos.length)continue; const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(r.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(r.nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(r.uv,2));
    if(r.tw.length)g.setAttribute('aTw',new THREE.Float32BufferAttribute(r.tw,4));
    const m=new THREE.Mesh(g,mat);m.matrixAutoUpdate=false;if(mat.transparent)m.renderOrder=2;root.add(m);
  }
  RAW.clear();
}
/** @param {THREE.BufferGeometry} g @param {number} w @param {number} h @param {number} d @param {number} sw @param {number} sh @param {number} sd */
function meterUV(g,w,h,d,sw,sh,sd){
  const uv=g.attributes.uv; let o=0;
  const faces=[[d,h,(sd+1)*(sh+1)],[d,h,(sd+1)*(sh+1)],[w,d,(sw+1)*(sd+1)],[w,d,(sw+1)*(sd+1)],[w,h,(sw+1)*(sh+1)],[w,h,(sw+1)*(sh+1)]];
  for(const [a,b,c] of faces){for(let i=0;i<c;i++)uv.setXY(o+i,uv.getX(o+i)*a,uv.getY(o+i)*b);o+=c}
}
const _E=new THREE.Euler(),_Q=new THREE.Quaternion(),_S=new THREE.Vector3(1,1,1),_P=new THREE.Vector3();
/** @param {number} x @param {number} y @param {number} z @param {number} [ry] @param {number} [rx] @param {number} [rz] @returns {THREE.Matrix4} */
export function xf(x,y,z,ry=0,rx=0,rz=0){_E.set(rx,ry,rz,'YXZ');_Q.setFromEuler(_E);_P.set(x,y,z);return new THREE.Matrix4().compose(_P,_Q,_S)}
/** @param {THREE.BufferGeometry} g @param {{start:number,count:number}} gr */
function groupGeo(g,gr){const s=new THREE.BufferGeometry();for(const k in g.attributes)s.setAttribute(k,g.attributes[k]);s.setIndex(new THREE.BufferAttribute(/** @type {THREE.BufferAttribute} */ (g.index).array.slice(gr.start,gr.start+gr.count),1));return s}
// box: x,z = centre, y = bottom. mat: material or [px,nx,py,ny,pz,nz] (null skips a face)
/** @param {number} x @param {number} y @param {number} z @param {number} w @param {number} h @param {number} d @param {BoxMat} mat @param {BoxOpts} [o] */
export function box(x,y,z,w,h,d,mat,o={}){
  const sl=o.seg||3, sg=(/** @type {number} */ v)=>Math.max(1,Math.min(o.max||24,Math.ceil(v/sl)));
  const g=new THREE.BoxGeometry(w,h,d,sg(w),sg(h),sg(d)); meterUV(g,w,h,d,sg(w),sg(h),sg(d));
  let m=xf(x,y+h/2,z,o.ry||0,o.rx||0,o.rz||0); if(o.parent)m=o.parent.clone().multiply(m);
  if(Array.isArray(mat))g.groups.forEach((gr,i)=>{if(mat[i])put(groupGeo(g,gr),mat[i],m)}); else put(g,mat,m);
}
/** @type {(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,mat:BoxMat,o?:BoxOpts)=>void} */
export const B=(x0,x1,y0,y1,z0,z1,mat,o)=>box((x0+x1)/2,y0,(z0+z1)/2,x1-x0,y1-y0,z1-z0,mat,o);
/** @param {THREE.BufferGeometry} g @param {(Mat|null|undefined)[]} mats @param {THREE.Matrix4} [m] */
export function putG(g,mats,m){g.groups.forEach((gr,i)=>{if(mats[i])put(groupGeo(g,gr),mats[i],m)})}
/** @type {(m:Mat,top?:Mat|null,bot?:Mat|null)=>(Mat|null)[]} */
export const B6=(m,top,bot)=>[m,m,top??m,bot===undefined?null:bot,m,m];
/** @param {number} x0 @param {number} x1 @param {number} z0 @param {number} z1 @param {number} y @param {Mat} mat @param {number} [seg] */
export function ground(x0,x1,z0,z1,y,mat,seg=4){
  const w=x1-x0,d=z1-z0,sx=Math.max(1,Math.min(200,Math.ceil(w/seg))),sz=Math.max(1,Math.min(200,Math.ceil(d/seg)));
  const g=new THREE.PlaneGeometry(w,d,sx,sz),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w,uv.getY(i)*d);
  g.rotateX(-Math.PI/2);put(g,mat,xf((x0+x1)/2,y,(z0+z1)/2));
}
/** @param {number} x0 @param {number} x1 @param {number} z0 @param {number} z1 @param {number} y @param {Mat} mat */
export function ceilQ(x0,x1,z0,z1,y,mat){const w=x1-x0,d=z1-z0,g=new THREE.PlaneGeometry(w,d,Math.ceil(w/2),Math.ceil(d/2)),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w,uv.getY(i)*d);g.rotateX(Math.PI/2);put(g,mat,xf((x0+x1)/2,y,(z0+z1)/2))}
const ROT={pz:0,nz:Math.PI,px:Math.PI/2,nx:-Math.PI/2};
/** @param {number} cx @param {number} cy @param {number} cz @param {number} w @param {number} h @param {Face} face @param {Mat|null} mat @param {{sx?:number,sy?:number,meters?:boolean,ry?:number,rx?:number}} [o] */
export function quad(cx,cy,cz,w,h,face,mat,o={}){
  const g=new THREE.PlaneGeometry(w,h,o.sx||Math.max(1,Math.ceil(w/3)),o.sy||Math.max(1,Math.ceil(h/3)));
  if(o.meters){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w,uv.getY(i)*h)}
  put(g,mat,xf(cx,cy,cz,ROT[face]+(o.ry||0),o.rx||0));
}
/** @type {(x:number,z0:number,z1:number,y0:number,y1:number,face:Face,mat:Mat|null)=>void} */
export const rectX=(x,z0,z1,y0,y1,face,mat)=>quad(x,(y0+y1)/2,(z0+z1)/2,z1-z0,y1-y0,face,mat,{meters:true});
/** @type {(z:number,x0:number,x1:number,y0:number,y1:number,face:Face,mat:Mat|null)=>void} */
export const rectZ=(z,x0,x1,y0,y1,face,mat)=>quad((x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,face,mat,{meters:true});
/** @param {number} x @param {number} y @param {number} z @param {number} r @param {number} h @param {Mat} mat @param {number} [seg] @param {number} [r2] */
export function cyl(x,y,z,r,h,mat,seg=14,r2){put(new THREE.CylinderGeometry(r2??r,r,h,seg,1),mat,xf(x,y+h/2,z))}
