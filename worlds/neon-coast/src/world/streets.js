// Streets, sidewalks, sea wall, boardwalk, benches and streetlights.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { M } from '../materials/factory.js';
import { LIGHTS, colA, colB, halo, light } from '../lights/registry.js';
import { DYN, MAT } from './refs.js';
import { B, box, ground, put, xf } from './batch.js';
import { blob } from './blobs.js';
import { proxy } from './proxies.js';

/** @param {number} x @param {number} y @param {number} z @param {number} ry */
export function bench(x,y,z,ry){const m=xf(x,y,z,ry);B(-0.25,0.25,0.42,0.48,-0.9,0.9,MAT.wood,{parent:m});B(-0.3,-0.22,0.48,0.95,-0.9,0.9,MAT.wood,{parent:m});
  for(const s of [-0.75,0.75])B(-0.25,0.25,0,0.42,s-0.04,s+0.04,MAT.darkMetal,{parent:m});blob(x,z,0.5,1.1,y);proxy(x,y+0.3,z,0.3,0.3,0.95)}
/** @param {number} x @param {number} z @param {number[]} arms arm directions (+1/-1, 0 = none) @param {()=>import('three').Color} colFn @param {import('three').Material} head @param {number} [h] @param {number} [y0] @param {number} [range] */
export function streetlight(x,z,arms,colFn,head,h=7.4,y0=0,range=19){
  box(x,y0,z,0.2,h,0.2,MAT.darkMetal);
  for(const s of arms){B(Math.min(x,x+s*2.2),Math.max(x,x+s*2.2),y0+h-0.25,y0+h-0.12,z-0.06,z+0.06,MAT.darkMetal);
    B(x+s*2.2-0.45,x+s*2.2+0.45,y0+h-0.36,y0+h-0.14,z-0.22,z+0.22,[MAT.darkMetal,MAT.darkMetal,MAT.darkMetal,head,MAT.darkMetal,MAT.darkMetal])}
  blob(x,z,0.4,0.4,y0); proxy(x,y0+0.35,z,0.14,0.35,0.14,0.6);
  const l=light(LIGHTS,x,y0+h-1,z,range,colFn,()=>2.6*P.lamp,{dir:[0,-1,0],cos:0.45});
  for(const s of arms)halo(l,x+s*2.2,y0+h-0.42,z,3.6,1/arms.length);
  return l;
}
export function buildStreets(){
  ground(12,18,-126,140,0.04,MAT.asphalt,4); ground(20,26,-126,140,0.04,MAT.asphalt,4);
  ground(18,20,-30,-20,0.04,MAT.asphalt,2); ground(18,20,75,85,0.04,MAT.asphalt,2);
  for(const [a,b] of [[-124,-30],[-20,75],[85,140]])B(18,20,0,0.2,a,b,[MAT.curb,MAT.curb,MAT.grassTop,null,MAT.curb,MAT.curb],{seg:6,max:60});
  ground(-112,12,-30,-20,0.04,MAT.asphalt,4); ground(-112,12,75,85,0.04,MAT.asphalt,4); ground(-19,-13,-126,140,0.035,MAT.asphalt,4);
  for(const [a,b] of [[-126,-30],[-20,75],[85,140]]){B(7,12,0,0.15,a,b,[MAT.curb,MAT.curb,MAT.walk,null,MAT.curb,MAT.curb],{seg:6,max:60});B(26,29.5,0,0.15,a,b,[MAT.curb,MAT.curb,MAT.walk,null,MAT.curb,MAT.curb],{seg:6,max:60})}
  for(let z=-122;z<138;z+=6){if((z>-34&&z<-18)||(z>71&&z<87))continue;ground(14.55,14.7,z,z+3,0.07,MAT.paint,2);ground(23.3,23.45,z,z+3,0.07,MAT.paint,2)}
  for(const zc of [-31.6,-18.4,73.4,86.6])for(let x=12.4;x<25.8;x+=1.1)ground(x,x+0.55,zc-1.2,zc+1.2,0.07,MAT.paint,2);
  for(const z of [-25,80]){ground(-112,12,z-0.08,z+0.08,0.07,MAT.paintY,4)}
  B(29.5,30.5,0,0.85,-126,140,[MAT.wCream,MAT.wCream,MAT.trim,null,MAT.wCream,MAT.wCream],{seg:6,max:60});
  B(29.46,29.5,0.45,0.6,-126,140,MAT.sTeal,{seg:9,max:40});
  B(30.5,35,0.3,0.75,-126,140,[MAT.wood,MAT.wood,MAT.planks,null,MAT.wood,MAT.wood],{seg:6,max:60});
  for(let z=-112;z<136;z+=24)if(Math.abs(z-52)>6)bench(34.3,0.75,z,0);
  DYN.globeA=M({color:'#000000',unlit:1});DYN.globeB=M({color:'#000000',unlit:1});
  [-116,-92,-68,-44,-8,16,40,64,94,118].forEach((z,i)=>streetlight(19,z,[-1,1],i%2?colB:colA,i%2?DYN.headB:DYN.headA,7.4,0.2,24));
  [-104,-80,-56,-32,-8,16,40,64,88,112,136].forEach((z,i)=>{const a=i%2===0;box(30.9,0.75,z,0.12,3.3,0.12,MAT.darkMetal);put(new THREE.SphereGeometry(0.26,16,12),a?DYN.globeB:DYN.globeA,xf(30.9,4.28,z));
    halo(light(LIGHTS,31.2,4.1,z,12,a?colB:colA,()=>1.2*P.lamp),30.9,4.28,z,1.8,1)});
  for(const [x,z] of [[-40,-21],[-80,-21],[-40,84],[-80,84]])streetlight(x,z,[0],z<0?colA:colB,z<0?DYN.headA:DYN.headB,7.4,0,18);
}
