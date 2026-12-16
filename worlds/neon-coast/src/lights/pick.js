// Per frame: every registry light's colour at the loop time, then the nearest NO outdoor and NI interior
// lights into the shared uniforms. Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { NO, NI, G } from '../core/uniforms.js';
import { LIGHTS, ILIGHTS } from './registry.js';

/**
 * Nearest-N: sort by distance (minus a share of the range), copy the first N into the uniform arrays.
 * The last few fade out as they approach the cut, so lights never pop.
 * @param {import('./registry.js').Light[]} list
 * @param {number} N slots
 * @param {THREE.Vector3[]} uP positions
 * @param {THREE.Color[]} uC colours
 * @param {number[]} uR ranges
 * @param {THREE.Vector4[] | null} uD spot direction and cone (outdoor only)
 * @param {THREE.Vector3} c camera position
 */
export function pick(list,N,uP,uC,uR,uD,c){
  for(const l of list)l.score=l.pos.distanceTo(c)-l.range*0.6;
  const s=[...list].sort((a,b)=>a.score-b.score),cut=s.length>N?s[N].score:Infinity;
  for(let i=0;i<N;i++){const l=s[i];if(!l){uC[i].setRGB(0,0,0);uR[i]=1;if(uD)uD[i].set(0,0,0,-1);continue}const fade=cut===Infinity?1:Math.min(1,(cut-l.score)/12);
    uP[i].copy(l.pos);uC[i].copy(l.cur).multiplyScalar(fade);uR[i]=l.range;if(uD){if(l.dir)uD[i].set(l.dir.x,l.dir.y,l.dir.z,l.cos);else uD[i].set(0,0,0,-1)}}
}

/**
 * Light colours at loop time tw (each light's `cur`), then the nearest lights into `G`.
 * @param {number} tw loop time, 0–1
 * @param {THREE.Vector3} camPos
 */
export function updateLights(tw,camPos){
  for(const l of LIGHTS)l.cur.copy(l.colorFn()).multiplyScalar(l.f(tw));
  for(const l of ILIGHTS)l.cur.copy(l.colorFn()).multiplyScalar(l.f(tw));
  pick(LIGHTS,NO,G.uLPos.value,G.uLCol.value,G.uLRange.value,G.uLDir.value,camPos); pick(ILIGHTS,NI,G.uIPos.value,G.uICol.value,G.uIRange.value,null,camPos);
}
