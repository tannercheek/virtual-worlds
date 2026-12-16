// Terrain: flat city, beach slope, the hill and the carved hill road.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { lerp, smooth } from '../core/math.js';
import { MAT, root } from './refs.js';

/* ---------------- terrain: flat city, beach slope, the hill, carved hill road ---------------- */
const ROAD_CTRL=[[19,-126],[19,-142],[14,-152],[0,-158],[-20,-161],[-38,-166],[-50,-176],[-50,-188],[-38,-194],[-18,-193],[2,-190],[20,-192],[30,-199],[26,-208],[12,-210],[2,-207]];
const roadCurve=new THREE.CatmullRomCurve3(ROAD_CTRL.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'centripetal');
export const ROAD_N=Math.round(roadCurve.getLength()), RS=roadCurve.getSpacedPoints(ROAD_N), ROAD_H=22.5, HW=3.6;
RS.forEach((p,i)=>{p.y=ROAD_H*Math.pow(i/ROAD_N,1.2)});
export const PAD={x:2,z:-205,r:7,y:ROAD_H};
/** @param {number} x @param {number} z */
export function terrN(x,z){
  let h=0;
  if(x>30)h=x<60?0.6-(x-30)*0.02:-(x-60)*0.06;
  if(x<-113)h=Math.min(h,-(-113-x)*0.4);
  if(z>142)h=Math.min(h,-(z-142)*0.3);
  const hill=38*Math.exp(-0.5*(((x+8)/50)**2+((z+235)/36)**2))*smooth(-122,-158,z);
  h=Math.max(h,hill);
  return Math.min(h,(104-x)*0.4-0.6,(x+136)*0.4-0.6,(z+312)*0.5-0.6);
}
/** @param {number} x @param {number} z */
export function roadNear(x,z){let bd=1e9,bi=0;for(let i=0;i<RS.length;i++){const p=RS[i],d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;bi=i}}return{d:Math.sqrt(bd),i:bi}}
/** @param {number} x @param {number} z @returns {number} */
export function terrH(x,z){
  let h=terrN(x,z);
  if(z<-118){
    const {d,i}=roadNear(x,z),m=1-smooth(HW+0.8,HW+7,d);if(m>0)h=lerp(h,RS[i].y-0.03,m);
    const mp=1-smooth(PAD.r,PAD.r+6,Math.hypot(x-PAD.x,z-PAD.z));if(mp>0)h=lerp(h,PAD.y-0.03,mp);
  }
  return h;
}
export function buildTerrain(){
  const X0=-138,X1=104,Z0=-314,Z1=168,S=2.5,nx=Math.round((X1-X0)/S),nz=Math.round((Z1-Z0)/S);
  const pos=[],uv=[],w=[],idx=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=X0+i*S,z=Z0+j*S,h=terrH(x,z);pos.push(x,h,z);uv.push(x,z);
    if(h>1.2&&z<-118)w.push(0,0,1);else if(x>29.5||h<-0.2)w.push(0,1,0);else if(x>-114&&z>-126&&z<144)w.push(1,0,0);else w.push(0,0,1);
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;idx.push(a,c,b,b,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('aW',new THREE.Float32BufferAttribute(w,3));g.setIndex(idx);g.computeVertexNormals();
  root.add(new THREE.Mesh(g,MAT.terrain));
}
