// Downtown towers: lit window patterns, crowns, billboard, searchlights.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { K, LIGHTS, bulb, light } from '../lights/registry.js';
import { DYN, MAT } from './refs.js';
import { B, B6, R, box, put, quad, xf } from './batch.js';
import { cap, circleFoot, foot, shell } from './footprint.js';
import { TCYAN, TMAG, TPINK, TTEAL } from './tubes.js';

/** @typedef {import('./batch.js').Mat} Mat */
/** @param {import('./footprint.js').Pt[]} pts @param {number} y0 @param {number} y1 @param {Mat} mat @param {number[]} tw window pattern (aTw) */
function tower(pts,y0,y1,mat,tw){const r=R(mat);shell(pts,y0,y1,mat,{vseg:3.4});while(r.tw.length/4<r.pos.length/3)r.tw.push(...tw);cap(pts,y1,MAT.roof)}
/** @type {number[][]} searchlights: [x, y, z, phase] */
export const SEARCH=[];
/** @type {(x:number,y:number,z:number,ph:number)=>void} aircraft warning light */
export const air=(x,y,z,ph)=>bulb(x,y,z,'#ff2030',3,ph,1,2,0.6);
export function buildDowntown(){
  { let f=foot(-52,-30,-76,-52,4,4).pts; tower(f,0,74,MAT.tower,[1,0,1.6,3.4]);
    B(-49,-33,74,77.5,-73,-55,B6(MAT.trim,MAT.roof)); shell(f,73.6,73.95,TCYAN,{out:0.1,vseg:9});
    for(const [x,z] of [[-48.6,-72.6],[-33.4,-72.6],[-48.6,-55.4],[-33.4,-55.4]])air(x,77.8,z,(x+z)*0.01);
    f=foot(-96,-74,-44,-14,3,3).pts; tower(f,0,40,MAT.towerDeco,[2,1,1.5,3.4]);
    f=foot(-93,-77,-41,-17,3,3).pts; tower(f,40,50,MAT.towerDeco,[3,1,1.5,3.4]);
    f=foot(-90,-80,-37,-21,2,2).pts; tower(f,50,58,MAT.towerDeco,[4,0,1.5,3.4]); shell(f,57.6,58,TMAG,{out:0.1,vseg:9});
    for(const z of [-36,-22])B(-74.3,-74,6,40,z-0.3,z+0.3,TPINK);
    SEARCH.push([-85,58.2,-29,0.3]); air(-85,59,-29,0.4);
    f=foot(-44,-26,20,40,2,2).pts; tower(f,0,26,MAT.tower,[5,0,1.6,3.4]);
    box(-27.9,26,24,0.2,5,0.2,MAT.darkMetal);box(-27.9,26,36,0.2,5,0.2,MAT.darkMetal);
    B(-28.3,-27.7,27.3,30.7,21.8,38.2,MAT.darkMetal); quad(-27.68,29,30,16,3,'px',DYN.billboard);
    B(-27.7,-26.6,27.05,27.25,22,38,MAT.darkMetal); for(let z=23;z<38;z+=3.5)bulb(-26.9,27.4,z,'#fff0d0',0,0,1,0,0.5);
    light(LIGHTS,-24.5,29,30,14,K('#ffd070'),()=>0.9*P.neon);
    f=circleFoot(-42,62,10,20).pts; tower(f,0,86,MAT.tower,[6,2,1.7,3.4]);
    put(new THREE.CylinderGeometry(0.5,9.6,12,20,1,true),MAT.tower,xf(-42,92,62)); box(-42,98,62,0.3,8,0.3,MAT.darkMetal);
    shell(f,85.6,86,TPINK,{out:0.12,vseg:9}); shell(f,79,79.35,TCYAN,{out:0.12,vseg:9}); air(-42,106.2,62,0.1); air(-42,92,62,0.6);
    f=foot(-100,-80,70,100,3,3).pts; tower(f,0,48,MAT.tower,[7,1,1.6,3.4]); SEARCH.push([-90,48.2,85,0.7]); air(-90,49,85,0.25);
    f=foot(-46,-26,96,122,3,3).pts; tower(f,0,44,MAT.towerDeco,[8,0,1.5,3.4]);
    f=foot(-43,-29,99,119,2,2).pts; tower(f,44,54,MAT.towerDeco,[9,0,1.5,3.4]); shell(f,53.6,54,TTEAL,{out:0.1,vseg:9}); SEARCH.push([-36,54.2,109,0.5]); air(-36,55,109,0.8);
    for(const [a,b,c,d,h,s,p] of [[-100,-80,-104,-66,30,10,0],[-74,-56,-126,-104,22,11,1],[-100,-82,112,138,20,12,0],[-74,-58,40,56,34,13,2],[-70,-56,-6,14,26,14,0],[-74,-58,-70,-52,18,15,1]])
      tower(foot(a,b,c,d,2,2).pts,0,h,s%2?MAT.towerDeco:MAT.tower,[s,p,1.6,3.4]);
  }
}
