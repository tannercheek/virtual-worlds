// Hi-Score arcade: storefront onto the strip, cabinets inside.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { M } from '../materials/factory.js';
import { hum, signMat } from '../materials/signs.js';
import { ILIGHTS, K, LIGHTS, light } from '../lights/registry.js';
import { DYN, MAT, TX } from './refs.js';
import { B, ceilQ, ground, put, quad, rectX, rectZ, xf } from './batch.js';
import { awning, cap, facadeHole, foot, ringTop, shell } from './footprint.js';
import { screenQuad } from './room.js';
import { TCYAN } from './tubes.js';
import { win } from './windows.js';
import { proxy } from './proxies.js';

const CAB=(()=>{const s=new THREE.Shape(),pts=/** @type {[number,number][]} */ ([[0,0],[0.78,0],[0.78,0.9],[0.84,0.94],[0.84,1.0],[0.56,1.08],[0.47,1.64],[0.62,1.7],[0.62,1.96],[0,1.96]]);
  s.moveTo(...pts[0]);pts.slice(1).forEach(p=>s.lineTo(...p));s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:0.74,bevelEnabled:false});g.translate(0,0,-0.37);return g})();
/** @param {number} x @param {number} y @param {number} z @param {number} ry @param {import('./batch.js').Mat} mat @param {number} mode screen mode @param {number} title marquee row (0-3) */
function cabinet(x,y,z,ry,mat,mode,title){
  const m=xf(x,y,z,ry); put(CAB,mat,m);
  { const c=Math.cos(ry),s=Math.sin(ry); proxy(x+c*0.42,y+0.95,z-s*0.42,Math.abs(c)*0.42+Math.abs(s)*0.37,0.95,Math.abs(s)*0.42+Math.abs(c)*0.37,0.8); }
  const sg=new THREE.PlaneGeometry(0.58,0.46);sg.rotateY(Math.PI/2);sg.rotateZ(0.16);sg.translate(0.535,1.36,0);screenQuad(sg,m,mode);
  const mg=new THREE.PlaneGeometry(0.7,0.24),uv=mg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,1-(title+1)/4+uv.getY(i)*0.25);
  mg.rotateY(Math.PI/2);mg.translate(0.625,1.83,0);put(mg,DYN.marquee,m);
  B(0.74,0.8,1.0,1.06,-0.2,-0.14,MAT.chrome,{parent:m}); B(0.74,0.8,1.0,1.04,0.05,0.25,DYN.arcTube,{parent:m});
}
/** @type {{x:number,y0:number,y1:number,z0:number,z1:number}[]} storefront glass panes (rain droplets) */
export const GLASSES=[];
function arcade(){
  const xf=7,x0=-7,z0=46,z1=73,r=2.5,H=7.8,PH=8.6,wall=MAT.wPink,st=MAT.sViolet;
  const {pts,front}=foot(x0,xf,z0,z1,r,0,5);
  shell(pts,0,PH,wall,{skip:[front]}); facadeHole(xf,z0+r,z1-r,0,PH,{z0:52,z1:62,y0:0.15,y1:3.4},wall);
  shell(pts,H,PH,wall,{out:-0.25,inner:true}); ringTop(pts,PH,-0.25,0.03,MAT.trim); cap(pts,H,MAT.roof);
  for(const y of [H-1.2,H-0.8])shell(pts,y,y+0.2,st,{out:0.05,vseg:20});
  shell(pts,PH-0.14,PH,TCYAN,{out:0.07,vseg:9});
  for(let z=50.5;z<=70;z+=3.4)win(xf,6.0,z,1.6,1.5,'px');
  const sm=signMat(TX.nArcade,hum(31),1.7); quad(xf+0.05,4.25,57,6.8,1.7,'px',sm);
  light(LIGHTS,xf+2.5,4.3,57,13,K('#40d8ff'),hum(31));
  quad(xf+0.04,1.7,67.5,4.6,3.1,'px',MAT.shutter,{meters:true}); awning(xf,3.4,65,70,1.2,MAT.awnTeal);
  for(const z of [52,55.3,58.6,62])B(xf-0.08,xf+0.06,0.15,3.4,z-0.07,z+0.07,MAT.chrome);
  B(xf-0.08,xf+0.06,3.3,3.42,52,62,MAT.chrome); B(xf-0.08,xf+0.06,1.1,1.16,58.6,62,MAT.chrome);
  GLASSES.push({x:xf-0.01,y0:0.15,y1:3.3,z0:52,z1:62});
  light(LIGHTS,xf+1.6,2.0,57,9,K('#c060ff'),()=>0.9*P.interior);
  // interior
  const X0=-6,Z0=52,Z1=62,Y0=0.15,Y1=3.6;
  ground(X0,7,Z0,Z1,Y0+0.005,MAT.checker,2); ceilQ(X0,7,Z0,Z1,Y1,MAT.arcCeil);
  rectX(X0,Z0,Z1,Y0,Y1,'px',MAT.arcWall); rectZ(Z0,X0,7,Y0,Y1,'pz',MAT.arcWall); rectZ(Z1,X0,7,Y0,Y1,'nz',MAT.arcWall); rectX(6.85,Z0,Z1,3.4,Y1,'nx',MAT.arcWall);
  const pm=signMat(TX.nPlay,hum(32),2.4); quad(X0+0.04,2.55,57,5.6,1.4,'px',pm);
  for(const z of [54.5,59.5])B(-4,4,Y1-0.05,Y1,z-0.04,z+0.04,DYN.arcTube);
  const cm=[MAT.cabBlack,MAT.cabPurple,MAT.cabTeal];
  for(let i=0;i<10;i++)cabinet(-5.2+i*0.95,Y0,Z0+0.02,-Math.PI/2,cm[i%3],i%6,i%4);
  for(let i=0;i<6;i++)cabinet(-5.2+i*0.95,Y0,Z1-0.02,Math.PI/2,cm[(i+1)%3],(i+3)%6,(i+2)%4);
  B(4.6,5.4,Y0,Y0+1.6,Z1-0.6,Z1,[MAT.cabTeal,MAT.cabTeal,MAT.cabTeal,null,MAT.cabTeal,MAT.cabTeal]); proxy(5.0,Y0+0.8,Z1-0.3,0.4,0.8,0.3,0.8);
  light(ILIGHTS,0.5,3.2,57,9,K('#c8a8ff'),()=>0.45*P.interior);
  light(ILIGHTS,-0.5,1.5,53.4,5,K('#ff4fa8'),()=>P.interior);
  light(ILIGHTS,-2.8,1.5,60.6,4.5,K('#3fe0ff'),()=>P.interior);
  light(ILIGHTS,-5.3,2.6,57,6,K('#ff6ec7'),hum(32));
}
export function buildArcade(){
  DYN.marquee=M({map:TX.marquee,color:'#000000',unlit:1}); DYN.arcTube=M({color:'#000000',unlit:1});
  arcade();
}
