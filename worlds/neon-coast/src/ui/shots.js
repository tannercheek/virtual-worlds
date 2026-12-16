// The fifteen built-in shots, and the views you save yourself (kept in localStorage).
// Moved verbatim from the prototype script (PLAN step 1.8).

import { P, DOF_DEFAULTS } from '../core/params.js';
import { PAD } from '../world/terrain.js';
import { cam, VIEW, aim } from '../render/camera.js';
import { resetTAA } from '../render/frame.js';
import { byId } from './dom.js';
import { toast } from './toast.js';
import { syncControl } from './controls.js';
import { cameraPose } from './share.js';

/** @typedef {{name:string, p:number[], t:number[], fov:number, sun:number, yaw?:number, pitch?:number}} Shot */
/** @typedef {{name:string, p:number[], yaw:number, pitch:number, fov:number, sun?:number, focus?:Record<string, number>}} SavedShot */

const DOF_KEYS=Object.keys(DOF_DEFAULTS);

/** @type {Shot[]} */
export const SHOTS=[
  {name:'Beach at sunset',p:[41.5,1.75,3.5],t:[100,5,55],fov:55,sun:44},
  {name:'Lifeguard tower',p:[57.5,1.3,-20.5],t:[49.5,3.9,-30.5],fov:55,sun:232},
  {name:'End of the pier',p:[131.5,4.0,52.5],t:[40,9,50],fov:55,sun:182},
  {name:'Ocean Drive looking north',p:[22.5,1.5,34],t:[16,5,-110],fov:55,sun:300},
  {name:'Hotel sign close-up',p:[14,15.5,-62],t:[8.4,25.5,-88],fov:34,sun:330},
  {name:'Parking garage roof',p:[-22.4,18.1,-6],t:[60,6,2],fov:55,sun:8},
  {name:'Hilltop overlook (wide)',p:[PAD.x+2.2,PAD.y+3.1,PAD.z-1.5],t:[-8,3,-40],fov:55,sun:84},
  {name:'Hotel balcony',p:[1.4,21.55,-72.3],t:[12,20.9,-73.6],fov:62,sun:2},
  {name:'Arcade window',p:[-3.2,1.65,60.2],t:[3.5,1.3,52.4],fov:58,sun:10},
  {name:'Under the bridge lights',p:[-108.8,2.3,86],t:[-300,4,48],fov:55,sun:190},
  {name:'Coco Shack',p:[31.8,1.7,-3],t:[40,2.4,7],fov:55,sun:20},
  {name:'Downtown searchlights',p:[-14,1.6,-24],t:[-60,32,-48],fov:60,sun:200},
  {name:'Arcade from the street',p:[17.5,1.5,54],t:[6,1.9,58],fov:55,sun:10},
  {name:'Last Call bar',p:[5.4,1.5,136.9],t:[-6,1.35,130.2],fov:60,sun:10},
  {name:'Hotel room at night',p:[5.9,21.6,-72.3],t:[1.0,21.0,-74.2],fov:62,sun:2}
];
/** @param {Shot} s */
export function setShot(s){resetTAA();aim(.../** @type {[number,number,number]} */(s.p),.../** @type {[number,number,number]} */(s.t));if(s.yaw!==undefined){VIEW.yaw=s.yaw;VIEW.pitch=/** @type {number} */(s.pitch)}if(s.fov){P.fov=s.fov;syncControl('fov')}if(s.sun!==undefined){P.sunAz=s.sun;syncControl('sunAz')}
  P.dofFocus=Math.min(200,Math.max(0.5,+Math.hypot(s.t[0]-s.p[0],s.t[1]-s.p[1],s.t[2]-s.p[2]).toFixed(1)));syncControl('dofFocus')}   // focus on what the shot looks at

/** @type {SavedShot[]} */
let mine=[];
/** @param {unknown} s */
const esc=s=>String(s).replace(/[&<>"']/g,c=>/** @type {Record<string,string>} */({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function drawShots(){
  byId('shots').innerHTML=SHOTS.map((s,i)=>`<button data-shot="${i}">${s.name}</button>`).join('')+
    mine.map((s,i)=>`<span class="mine"><button data-mine="${i}">${esc(s.name)}</button><button data-del="${i}" aria-label="Delete ${esc(s.name)}">×</button></span>`).join('');
}
function storeShots(){try{localStorage.setItem('neoncoast-shots',JSON.stringify(mine))}catch(e){}}

export function initShots(){
  try{mine=JSON.parse(localStorage.getItem('neoncoast-shots')||'[]')}catch(e){mine=[]}
  drawShots();
  byId('shots').addEventListener('click',e=>{const b=/** @type {HTMLElement} */(e.target).closest('button');if(!b)return;
    if(b.dataset.shot)setShot(SHOTS[+b.dataset.shot]);
    if(b.dataset.mine){const s=mine[+b.dataset.mine];cam.position.set(.../** @type {[number,number,number]} */(s.p));VIEW.yaw=s.yaw;VIEW.pitch=s.pitch;P.fov=s.fov;syncControl('fov');if(s.sun!==undefined){P.sunAz=s.sun;syncControl('sunAz')}
      if(s.focus)for(const k of DOF_KEYS)if(typeof s.focus[k]==='number'){P[k]=s.focus[k];syncControl(k)}}
    if(b.dataset.del){mine.splice(+b.dataset.del,1);storeShots();drawShots()}});
  byId('saveShot').onclick=()=>{mine.push({name:'View '+(mine.length+1),...cameraPose(),fov:P.fov,sun:P.sunAz,focus:Object.fromEntries(DOF_KEYS.map(k=>[k,+P[k]]))});storeShots();drawShots();toast('View saved')};
}
