// Last Call: a small bar, neon on the back wall, window onto the street.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { M } from '../materials/factory.js';
import { hum, signMat } from '../materials/signs.js';
import { ILIGHTS, K, LIGHTS, halo, light } from '../lights/registry.js';
import { DYN, MAT, TX } from './refs.js';
import { GLASSES } from './arcade.js';
import { B, ceilQ, cyl, ground, put, quad, rectX, rectZ } from './batch.js';
import { cap, facadeHole, foot, ringTop, shell } from './footprint.js';
import { chair } from './room.js';
import { TCYAN, TORANGE, TPINK } from './tubes.js';
import { win } from './windows.js';
import { proxy } from './proxies.js';

function bar(){
  const xf=7,x0=-7,z0=124,z1=140,r=2.5,H=7.2,PH=8.0,wall=MAT.wSand,st=MAT.sOrange;
  const {pts,front}=foot(x0,xf,z0,z1,r,0);
  shell(pts,0,PH,wall,{skip:[front]}); facadeHole(xf,z0+r,z1-r,0,PH,{z0:127.5,z1:136.5,y0:0.15,y1:3.3},wall);
  shell(pts,H,PH,wall,{out:-0.25,inner:true}); ringTop(pts,PH,-0.25,0.03,MAT.trim); cap(pts,H,MAT.roof);
  for(const y of [H-1.2,H-0.8])shell(pts,y,y+0.2,st,{out:0.05,vseg:20});
  shell(pts,PH-0.14,PH,TORANGE,{out:0.07,vseg:9});
  for(let z=127.5;z<=137;z+=3)win(xf,5.6,z,1.5,1.5,'px');
  const sw=10,sh=sw*48/256,x=xf-1.2,lc=signMat(TX.nLastCall,hum(81),2.2);
  for(let z=132-sw/2+0.6;z<=132+sw/2-0.5;z+=2.6)B(x-0.06,x+0.06,PH,PH+sh+0.4,z-0.06,z+0.06,MAT.darkMetal);
  B(x-0.08,x-0.03,PH+0.25,PH+sh+0.35,132-sw/2,132+sw/2,MAT.finDark); quad(x+0.02,PH+0.3+sh/2,132,sw,sh,'px',lc);
  light(LIGHTS,xf+2,PH+1,132,16,K('#ff6ec7'),hum(81));
  quad(xf+0.05,3.95,132,4.4,1.1,'px',signMat(TX.nCocktails,hum(82),2.0));
  for(const z of [127.5,130.5,133.5,136.5])B(xf-0.08,xf+0.06,0.15,3.3,z-0.07,z+0.07,MAT.chrome);
  B(xf-0.08,xf+0.06,3.2,3.32,127.5,136.5,MAT.chrome);
  GLASSES.push({x:xf-0.01,y0:0.15,y1:3.2,z0:127.5,z1:136.5});
  light(LIGHTS,xf+1.6,2.0,132,9,K('#ffa0c8'),()=>0.9*P.interior);
  const X0=-6,X1=6.85,Z0=126,Z1=138,Y0=0.15,Y1=3.5;
  ground(X0,7,Z0,Z1,Y0+0.005,MAT.checker,2); ceilQ(X0,7,Z0,Z1,Y1,MAT.panel);
  rectX(X0,Z0,Z1,Y0,Y1,'px',MAT.panel); rectZ(Z0,X0,7,Y0,Y1,'pz',MAT.panel); rectZ(Z1,X0,7,Y0,Y1,'nz',MAT.panel);
  rectX(X1,Z0,127.5,Y0,Y1,'nx',MAT.panel); rectX(X1,136.5,Z1,Y0,Y1,'nx',MAT.panel); rectX(X1,127.5,136.5,3.3,Y1,'nx',MAT.panel);
  rectZ(127.5,X1,7,Y0,3.3,'pz',MAT.intTrim); rectZ(136.5,X1,7,Y0,3.3,'nz',MAT.intTrim);
  // back bar: backlit bottles, shelves, neon tubes, script sign
  B(X0,X0+0.6,Y0,Y0+1.0,127.4,136.6,[MAT.panel,MAT.panel,MAT.barTop,null,MAT.panel,MAT.panel]); proxy(X0+0.3,Y0+0.5,132,0.3,0.5,4.6,0.6);
  quad(X0+0.03,Y0+1.85,132,7.6,1.5,'px',DYN.bottles);
  for(const y of [Y0+1.18,Y0+1.6,Y0+2.02,Y0+2.6])B(X0,X0+0.32,y-0.03,y,128.2,135.8,MAT.intWood);
  quad(X0+0.04,Y0+3.0,132,2.6,0.65,'px',signMat(TX.nCocktails,hum(83),2.2));
  B(X0+0.02,X0+0.07,Y0+2.78,Y0+2.83,127.2,136.8,TPINK); B(X0+0.02,X0+0.07,Y0+0.95,Y0+3.2,127.0,127.06,TCYAN); B(X0+0.02,X0+0.07,Y0+0.95,Y0+3.2,136.94,137.0,TCYAN);
  // counter, foot rail, stools, pendants
  B(-3.6,-2.95,Y0,Y0+1.02,127.8,136.2,[MAT.panel,MAT.panel,null,null,MAT.panel,MAT.panel]);
  B(-3.75,-2.75,Y0+1.02,Y0+1.1,127.6,136.4,MAT.barTop); proxy(-3.27,Y0+0.5,132,0.38,0.5,4.3,0.8); B(-2.8,-2.74,Y0+0.22,Y0+0.27,127.9,136.1,MAT.chrome);
  for(let z=128.4;z<136;z+=1.25){cyl(-2.15,Y0,z,0.035,0.72,MAT.chrome,10);cyl(-2.15,Y0+0.72,z,0.2,0.09,MAT.vinyl,16);cyl(-2.15,Y0,z,0.18,0.03,MAT.chrome,16);proxy(-2.15,Y0+0.4,z,0.19,0.4,0.19,0.8)}
  const pl=[];
  for(const z of [129.5,132,134.5]){B(-3.23,-3.21,Y0+2.65,Y1,z-0.01,z+0.01,MAT.darkMetal);put(new THREE.CylinderGeometry(0.06,0.24,0.26,16,1,true),DYN.pendant,new THREE.Matrix4().makeTranslation(-3.22,Y0+2.52,z));pl.push(z)}
  // jukebox, tables by the window
  B(3.0,4.1,Y0,Y0+1.55,Z1-0.6,Z1,[MAT.cabPurple,MAT.cabPurple,MAT.chrome,null,MAT.cabPurple,MAT.cabPurple]); quad(3.55,Y0+0.9,Z1-0.61,0.95,1.4,'nz',DYN.juke); proxy(3.55,Y0+0.75,Z1-0.3,0.55,0.75,0.3,0.8);
  for(const z of [128.6,131.8]){cyl(4.6,Y0,z,0.05,0.72,MAT.chrome,10);cyl(4.6,Y0+0.72,z,0.42,0.04,MAT.barTop,18);proxy(4.6,Y0+0.38,z,0.4,0.38,0.4,0.7);chair(4.6,Y0,z-0.75,-Math.PI/2,MAT.vinyl);chair(4.6,Y0,z+0.75,Math.PI/2,MAT.vinyl)}
  light(ILIGHTS,-5.2,Y0+2.0,132,7.5,K('#ff9ad0'),t=>1.3*hum(83)(t));
  B(-6,6.8,Y1-0.06,Y1-0.01,Z0+0.02,Z0+0.08,TPINK); B(-6,6.8,Y1-0.06,Y1-0.01,Z1-0.08,Z1-0.02,TCYAN);
  light(ILIGHTS,0.5,Y1-0.3,Z0+0.4,7,K('#ff4fa8'),t=>0.7*hum(102)(t)); light(ILIGHTS,0.5,Y1-0.3,Z1-0.4,7,K('#00d8ff'),t=>0.7*hum(101)(t));
  const p1=light(ILIGHTS,-3.2,Y0+2.3,129.8,5.5,K('#ffc890'),()=>1.4*P.interior), p2=light(ILIGHTS,-3.2,Y0+2.3,134.2,5.5,K('#ffc890'),()=>1.4*P.interior);
  halo(p1,-3.22,Y0+2.4,129.5,0.8,0.7); halo(p1,-3.22,Y0+2.4,132,0.8,0.35); halo(p2,-3.22,Y0+2.4,132,0.8,0.35); halo(p2,-3.22,Y0+2.4,134.5,0.8,0.7);
  light(ILIGHTS,3.55,Y0+1.0,Z1-1.4,4.5,K('#40d8ff'),()=>0.8*P.interior);
  light(ILIGHTS,2,Y1-0.3,131.5,9,K('#c8a8ff'),()=>0.55*P.interior);
}
export function buildBar(){
  DYN.bottles=M({map:TX.bottles,color:'#000000',unlit:1}); DYN.juke=M({map:TX.juke,color:'#000000',unlit:1}); DYN.pendant=M({color:'#000000',unlit:1,side:THREE.DoubleSide});
  bar();
}
