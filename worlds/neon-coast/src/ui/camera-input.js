// Drag, wheel and keyboard control of the camera, plus the Space and H shortcuts.
// Moved verbatim from the prototype script (PLAN step 1.8). The camera itself is in render/camera.js.

import * as THREE from 'three';
import { cam, VIEW } from '../render/camera.js';
import { view, fit } from './view.js';
import { togglePlay } from './transport.js';

/** @type {Record<string, boolean>} */
const keys={};
/** @type {{x:number,y:number}|null} */
let drag=null;
/** @param {KeyboardEvent} e */
const typing=e=>{const el=/** @type {HTMLInputElement} */(e.target);return /INPUT|SELECT|TEXTAREA/.test(el.tagName)&&el.type!=='range'};
export function initCameraInput(){
  view.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId)});
  view.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};VIEW.yaw-=dx*0.0035;VIEW.pitch=Math.max(-1.5,Math.min(1.5,VIEW.pitch-dy*0.0035))});
  view.addEventListener('pointerup',()=>drag=null); view.addEventListener('pointercancel',()=>drag=null);
  view.addEventListener('wheel',e=>{e.preventDefault();const f=new THREE.Vector3();cam.getWorldDirection(f);cam.position.addScaledVector(f,-e.deltaY*0.006)},{passive:false});
  addEventListener('keydown',e=>{if(typing(e))return;keys[e.code]=true;
    if(e.code==='KeyH')document.body.classList.toggle('hide-ui'),fit();
    if(e.code==='Space'){e.preventDefault();togglePlay()}
    if(/Arrow|Space/.test(e.code)&&/** @type {HTMLInputElement} */(e.target).type!=='range')e.preventDefault()});
  addEventListener('keyup',e=>keys[e.code]=false);
  addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
}
/** Apply the held keys for dt seconds, and point the camera along the saved view. @param {number} dt */
export function move(dt){
  const sp=(keys.ShiftLeft||keys.ShiftRight?14:3.2)*dt, f=new THREE.Vector3(), r=new THREE.Vector3(Math.cos(VIEW.yaw),0,-Math.sin(VIEW.yaw));
  cam.rotation.set(VIEW.pitch,VIEW.yaw,0,'YXZ'); cam.getWorldDirection(f);
  if(keys.KeyW)cam.position.addScaledVector(f,sp); if(keys.KeyS)cam.position.addScaledVector(f,-sp);
  if(keys.KeyD)cam.position.addScaledVector(r,sp); if(keys.KeyA)cam.position.addScaledVector(r,-sp);
  if(keys.KeyE)cam.position.y+=sp; if(keys.KeyQ)cam.position.y-=sp;
  if(keys.ArrowLeft)VIEW.yaw+=dt*1.2; if(keys.ArrowRight)VIEW.yaw-=dt*1.2; if(keys.ArrowUp)VIEW.pitch=Math.min(1.5,VIEW.pitch+dt*0.9); if(keys.ArrowDown)VIEW.pitch=Math.max(-1.5,VIEW.pitch-dt*0.9);
  cam.rotation.set(VIEW.pitch,VIEW.yaw,0,'YXZ');
}
