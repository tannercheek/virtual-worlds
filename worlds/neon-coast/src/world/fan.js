// The hotel room's moving parts: a ceiling fan (whole turns per loop) and sheer curtains that sway with the wind.
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { cyc } from '../core/clock.js';
import { DYN, MAT, root } from './refs.js';
import { RM } from './room.js';

/** @type {THREE.Group} */ let fan;

/** Adds the fan and the curtains to the world. */
export function buildFan(){
  fan=new THREE.Group(); fan.position.set(3.6,RM.Y1,-73); root.add(fan);
  {const mk=(/** @type {THREE.BufferGeometry} */ g,/** @type {THREE.Material} */ m,/** @type {number} */ x,/** @type {number} */ y,/** @type {number} */ z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);fan.add(o);return o};
   mk(new THREE.CylinderGeometry(0.025,0.025,0.4,5),MAT.intMetal,0,-0.2,0); mk(new THREE.CylinderGeometry(0.13,0.1,0.16,8),MAT.intWood,0,-0.46,0);
   mk(new THREE.CylinderGeometry(0.1,0.04,0.1,8),DYN.lamp,0,-0.58,0);
   for(let i=0;i<5;i++){const a=i/5*Math.PI*2,b=new THREE.Mesh(new THREE.BoxGeometry(0.72,0.02,0.15),MAT.rattan);b.position.set(Math.cos(a)*0.48,-0.47,Math.sin(a)*0.48);b.rotation.set(0.12,-a,0);fan.add(b)}}
  {const pos=/** @type {number[]} */ ([]),nor=/** @type {number[]} */ ([]),uv=/** @type {number[]} */ ([]),cur=/** @type {number[]} */ ([]),top=RM.OY1+0.18;
   [[RM.OZ0+0.05,0],[RM.OZ1-1.15,1]].forEach(([z0,pi])=>{const g=new THREE.PlaneGeometry(1.1,2.72,6,12).toNonIndexed();g.rotateY(-Math.PI/2);g.translate(RM.X1-0.12,top-1.36,z0+0.55);
     const p=g.attributes.position;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(-1,0,0);uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i));cur.push((top-p.getY(i))/2.72,pi*1.7)}});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('aCur',new THREE.Float32BufferAttribute(cur,2));
   const m=new THREE.Mesh(g,MAT.curtain);m.renderOrder=2;root.add(m)}
}

/** Per frame: the fan's angle at loop time tw. @param {number} tw */
export function spinFan(tw){
  fan.rotation.y=-Math.PI*2*tw*cyc(0.6);
}
