// Light registry (loop-safe intensity functions), halo and bulb lists. The world fills them while it builds;
// pick.js chooses the nearest lights each frame and halos.js draws the bulbs and halos.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { P } from '../core/params.js';

/* ---------------- lights registry (nearest-N, loop-safe intensity functions) ---------------- */
/** @typedef {{pos:THREE.Vector3,range:number,colorFn:()=>THREE.Color,f:(t:number)=>number,cur:THREE.Color,dir:THREE.Vector3|null,cos:number,score:number}} Light
 * colorFn and f are pure functions of the loop clock; cur is this frame's colour x intensity; score is pick()'s sort key */
export const LIGHTS=/** @type {Light[]} */ ([]), ILIGHTS=/** @type {Light[]} */ ([]);
/** @param {Light[]} list LIGHTS or ILIGHTS @param {number} x @param {number} y @param {number} z @param {number} range @param {()=>THREE.Color} colorFn @param {(t:number)=>number} f intensity at loop time t @param {{dir?:[number,number,number],cos?:number}} [o] spot direction and cone @returns {Light} */
export function light(list,x,y,z,range,colorFn,f,o={}){const l={pos:new THREE.Vector3(x,y,z),range,colorFn,f,cur:new THREE.Color(),dir:o.dir?new THREE.Vector3(...o.dir).normalize():null,cos:o.cos??-1,score:0};list.push(l);return l}
/** @type {{l:Light,x:number,y:number,z:number,size:number,k:number}[]} */
export const HALOS=[];   // soft glow sprites that follow a light's colour and intensity
/** @param {Light} l @param {number} x @param {number} y @param {number} z @param {number} size @param {number} [k] */
export function halo(l,x,y,z,size,k=1){HALOS.push({l,x,y,z,size,k});return l}
/** @type {(hex:THREE.ColorRepresentation)=>()=>THREE.Color} a constant colour function */
export const K=hex=>{const c=new THREE.Color(hex);return()=>c};
const TA=new THREE.Color(),TB=new THREE.Color(),TI=new THREE.Color();
export const colA=()=>TA.set(P.lampA), colB=()=>TB.set(P.lampB), colI=()=>TI.set(P.interiorColor);
/* ---------------- small lights as points: bulbs, chase, twinkle, aircraft ---------------- */
/** @type {{pos:number[],col:number[],mode:number[],size:number[]}} */
export const BU={pos:[],col:[],mode:[],size:[]};
// mode: 0 steady, 1 twinkle (a=phase), 2 chase (a=index, b=period), 3 blink (a=phase); grp: 0 lamps, 1 neon, 2 aircraft, 3 strings
/** @param {number} x @param {number} y @param {number} z @param {THREE.ColorRepresentation} hex @param {number} [mode] @param {number} [a] @param {number} [b] @param {number} [grp] @param {number} [size] */
export function bulb(x,y,z,hex,mode=0,a=0,b=1,grp=0,size=0.28){const c=new THREE.Color(hex);BU.pos.push(x,y,z);BU.col.push(c.r,c.g,c.b);BU.mode.push(mode,a,b,grp);BU.size.push(size)}
