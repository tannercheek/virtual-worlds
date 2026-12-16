// Hotel room on the 7th floor of The Coral.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { cyc } from '../core/clock.js';
import { P } from '../core/params.js';
import { pnoise } from '../core/rng.js';
import { ILIGHTS, K, colI, halo, light } from '../lights/registry.js';
import { DYN, MAT } from './refs.js';
import { B, ceilQ, cyl, ground, put, quad, rectX, rectZ, xf } from './batch.js';
import { proxy } from './proxies.js';

export const RM={X0:0.6,X1:6.85,Z0:-75.5,Z1:-70.5,Y0:20,Y1:23,OZ0:-74.5,OZ1:-71.5,OY1:22.6};
/** @type {{pos:number[],uv:number[],mode:number[]}} screen quads (arcade cabinets and the CRT) */
export const SCR={pos:[],uv:[],mode:[]};
/** @param {THREE.BufferGeometry} g @param {THREE.Matrix4|null} m @param {number} mode */
export function screenQuad(g,m,mode){g=g.toNonIndexed();if(m)g.applyMatrix4(m);const p=g.attributes.position.array,u=g.attributes.uv.array;for(let i=0;i<p.length;i++)SCR.pos.push(p[i]);for(let i=0;i<u.length;i++)SCR.uv.push(u[i]);for(let i=0;i<p.length/3;i++)SCR.mode.push(mode)}
/** @param {number} x @param {number} y @param {number} z @param {number} ry @param {THREE.Material} mat */
export function chair(x,y,z,ry,mat){const m=xf(x,y,z,ry); proxy(x,y+0.3,z,0.32,0.3,0.32,0.8);
  B(-0.32,0.32,0.36,0.46,-0.3,0.3,mat,{parent:m});B(-0.34,-0.24,0.36,0.95,-0.32,0.32,mat,{parent:m});
  for(const s of [-1,1])B(-0.34,0.34,0.36,0.66,s*0.3-0.04,s*0.3+0.04,mat,{parent:m});
  for(const [a,b] of [[-0.28,-0.26],[0.28,-0.26],[-0.28,0.26],[0.28,0.26]])B(a-0.03,a+0.03,0,0.36,b-0.03,b+0.03,mat,{parent:m});
}
export function hotelRoom(){
  const {X0,X1,Z0,Z1,Y0,Y1,OZ0,OZ1,OY1}=RM;
  ground(X0,7,Z0,Z1,Y0+0.004,MAT.carpet,2); ceilQ(X0,7,Z0,Z1,Y1,MAT.ceil);
  rectX(X0,Z0,-72.6,Y0,Y1,'px',MAT.paper); rectX(X0,-71.6,Z1,Y0,Y1,'px',MAT.paper); rectX(X0,-72.6,-71.6,Y0+2.15,Y1,'px',MAT.paper); rectZ(Z0,X0,7,Y0,Y1,'pz',MAT.paper);
  // bathroom behind the back wall: door ajar, light spilling into the room
  { const bx=-1.8;
    ground(bx,X0,-73.3,-70.6,Y0+0.004,MAT.tile,1); ceilQ(bx,X0,-73.3,-70.6,Y0+2.6,MAT.tile);
    rectX(bx,-73.3,-70.6,Y0,Y0+2.6,'px',MAT.tile); rectZ(-73.3,bx,X0,Y0,Y0+2.6,'pz',MAT.tile); rectZ(-70.6,bx,X0,Y0,Y0+2.6,'nz',MAT.tile);
    B(bx+0.05,bx+0.6,Y0,Y0+0.85,-72.4,-71.6,MAT.intTrim); rectX(bx+0.01,-72.3,-71.7,Y0+1.1,Y0+1.9,'px',MAT.mirror);
    B(-0.8,-0.4,Y0+2.55,Y0+2.6,-72.2,-71.8,DYN.lamp);
    B(X0,X0+0.05,Y0,Y0+2.2,-72.68,-72.6,MAT.intTrim); B(X0,X0+0.05,Y0,Y0+2.2,-71.6,-71.52,MAT.intTrim); B(X0,X0+0.05,Y0+2.15,Y0+2.23,-72.68,-71.52,MAT.intTrim);
    B(-0.025,0.025,0,2.12,0,0.95,MAT.intTrim,{parent:xf(X0+0.04,Y0,-71.6,0.5)});
    light(ILIGHTS,-0.6,Y0+2.2,-72.0,5.5,K('#fff0d8'),()=>1.3*P.interior);
  } rectZ(Z1,X0,7,Y0,Y1,'nz',MAT.paper);
  rectX(X1,Z0,OZ0,Y0,Y1,'nx',MAT.paper); rectX(X1,OZ1,Z1,Y0,Y1,'nx',MAT.paper); rectX(X1,OZ0,OZ1,OY1,Y1,'nx',MAT.paper);
  rectZ(OZ0,X1,7,Y0,OY1,'pz',MAT.intTrim); rectZ(OZ1,X1,7,Y0,OY1,'nz',MAT.intTrim); ceilQ(X1,7,OZ0,OZ1,OY1,MAT.intTrim);
  B(X0,X1,Y0,Y0+0.12,Z0,Z0+0.03,MAT.intTrim);B(X0,X1,Y0,Y0+0.12,Z1-0.03,Z1,MAT.intTrim);B(X0,X0+0.03,Y0,Y0+0.12,Z0,Z1,MAT.intTrim);
  B(X0,7,Y1-0.12,Y1,Z0,Z0+0.04,MAT.intTrim);B(X0,7,Y1-0.12,Y1,Z1-0.04,Z1,MAT.intTrim);
  // bed, headboard on the north wall
  B(1.9,3.7,Y0,Y0+0.42,Z0+0.05,Z0+2.2,MAT.rattan); B(1.95,3.65,Y0+0.42,Y0+0.66,Z0+0.1,Z0+2.15,MAT.linen);
  B(1.93,3.67,Y0+0.66,Y0+0.72,Z0+0.75,Z0+2.17,MAT.cover);
  B(2.05,2.75,Y0+0.66,Y0+0.82,Z0+0.15,Z0+0.6,MAT.linen); B(2.85,3.55,Y0+0.66,Y0+0.82,Z0+0.15,Z0+0.6,MAT.linen);
  B(1.8,3.8,Y0,Y0+1.35,Z0,Z0+0.1,MAT.rattan); proxy(2.8,Y0+0.36,Z0+1.12,0.9,0.36,1.07);
  B(0.9,1.6,Y0,Y0+0.6,Z0+0.05,Z0+0.55,MAT.rattan); proxy(1.25,Y0+0.3,Z0+0.3,0.35,0.3,0.25); cyl(1.25,Y0+0.6,Z0+0.3,0.05,0.3,MAT.intMetal,6); cyl(1.25,Y0+0.9,Z0+0.3,0.21,0.28,DYN.lamp,14,0.13);
  B(4.0,4.7,Y0,Y0+0.6,Z0+0.05,Z0+0.55,MAT.rattan); proxy(4.35,Y0+0.3,Z0+0.3,0.35,0.3,0.25);
  quad(2.8,Y0+2.0,Z0+0.03,1.4,0.85,'pz',MAT.art);
  // dresser and the CRT
  B(2.0,4.2,Y0,Y0+0.85,Z1-0.5,Z1,MAT.intWood); proxy(3.1,Y0+0.42,Z1-0.25,1.1,0.42,0.25); B(2.75,3.55,Y0+0.85,Y0+1.5,Z1-0.6,Z1-0.05,MAT.beige);
  B(3.0,3.3,Y0+1.5,Y0+1.53,Z1-0.4,Z1-0.2,MAT.intMetal);
  { const g=new THREE.PlaneGeometry(0.6,0.46); g.rotateY(Math.PI); g.translate(3.15,Y0+1.18,Z1-0.61); screenQuad(g,null,6); }
  // rattan chairs, glass table, plant
  chair(5.95,Y0,Z0+0.5,Math.PI*0.75,MAT.rattan); chair(5.2,Y0,Z1-0.6,-Math.PI*0.6,MAT.rattan);
  cyl(4.9,Y0,Z0+0.95,0.04,0.5,MAT.intMetal,6); cyl(4.9,Y0+0.5,Z0+0.95,0.42,0.03,MAT.intGlass,12); proxy(4.9,Y0+0.25,Z0+0.95,0.3,0.25,0.3,0.5);
  cyl(6.45,Y0,Z1-0.35,0.2,0.42,MAT.intTrim,8); proxy(6.45,Y0+0.21,Z1-0.35,0.2,0.21,0.2);
  for(const a of [0,Math.PI/2]){const g=new THREE.PlaneGeometry(0.9,1.1);g.rotateY(a);put(g,MAT.plant,xf(6.45,Y0+0.95,Z1-0.35))}
  // French doors swung inward
  for(const [hz,th] of [[OZ0,-1.309],[OZ1,-1.833]]){const m=xf(X1-0.02,Y0,hz,th);
    B(-0.03,0.03,0,2.55,0,0.06,MAT.intTrim,{parent:m});B(-0.03,0.03,0,2.55,1.39,1.45,MAT.intTrim,{parent:m});
    B(-0.03,0.03,0,0.12,0,1.45,MAT.intTrim,{parent:m});B(-0.03,0.03,2.43,2.55,0,1.45,MAT.intTrim,{parent:m});B(-0.03,0.03,1.2,1.26,0,1.45,MAT.intTrim,{parent:m});
    const g=new THREE.PlaneGeometry(1.35,2.4);g.rotateY(Math.PI/2);g.translate(0,1.28,0.725);put(g,MAT.clearGlass,m);
  }
  B(X1-0.05,X1+0.02,OY1+0.18,OY1+0.22,OZ0-0.7,OZ1+0.7,MAT.intMetal);  // curtain rod
  // balcony chair + table
  chair(8.25,Y0,-74.2,Math.PI,MAT.rattan); cyl(8.2,Y0,-72.9,0.04,0.55,MAT.metal,6); cyl(8.2,Y0+0.55,-72.9,0.32,0.03,MAT.white,10); proxy(8.2,Y0+0.28,-72.9,0.3,0.28,0.3,0.6);
  // interior lights: bedside lamp, CRT glow, fan bowl
  halo(light(ILIGHTS,1.25,Y0+1.0,Z0+0.35,6,K('#ffb070'),()=>1.1*P.interior),1.25,Y0+1.04,Z0+0.3,0.9,0.6);
  cyl(4.35,Y0+0.6,Z0+0.3,0.05,0.3,MAT.intMetal,6); cyl(4.35,Y0+0.9,Z0+0.3,0.21,0.28,DYN.lamp,14,0.13);
  halo(light(ILIGHTS,4.35,Y0+1.0,Z0+0.35,6,K('#ffb070'),()=>0.95*P.interior),4.35,Y0+1.04,Z0+0.3,0.9,0.6);
  light(ILIGHTS,3.15,Y0+1.2,Z1-1.3,4.5,K('#6fb0ff'),t=>P.interior*(0.7+0.3*pnoise(t,cyc(18),61)));
  light(ILIGHTS,3.6,Y1-0.55,-73,6.5,colI,()=>0.45*P.interior);
}
