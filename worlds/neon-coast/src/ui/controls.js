// The control rail: builds it from GROUPS, keeps it showing P, and applies moods and render styles.
// Moved verbatim from the prototype script (PLAN step 1.8).

import * as THREE from 'three';
import { MOODS, STYLE_PS4, STYLE_PS4_LITE, STYLE_PS3, STYLE_PS2, P } from '../core/params.js';
import { D2R } from '../core/math.js';
import { cam } from '../render/camera.js';
import { setTexFilter } from '../render/renderer.js';
import { resetTAA } from '../render/frame.js';
import { byId } from './dom.js';
import { GROUPS } from './groups.js';
import { toast } from './toast.js';
import { setRes, fit } from './view.js';
import { transport, updateTime } from './transport.js';

/** @type {Record<string, import('./groups.js').ControlItem>} */
const ITEMS={}; GROUPS.forEach(g=>g.items.forEach(it=>{if(it.k)ITEMS[it.k]=it}));

/** @param {import('./groups.js').ControlItem} it @param {any} v */
const fmt=(it,v)=>it.type==='color'||it.type==='select'?'':(+v).toFixed(Number(it.step)>=1?0:Number(it.step)>=0.01?2:Number(it.step)>=0.001?3:4);
/** Show P[k] in its control. @param {string} k */
export function syncControl(k){const el=/** @type {HTMLInputElement|null} */(document.getElementById('p-'+k));if(!el)return;el.value=P[k];const v=document.getElementById('v-'+k);if(v)v.textContent=fmt(ITEMS[k],P[k])}
export function syncAll(){Object.keys(ITEMS).forEach(syncControl);updateTime()}
/** @param {string} name */
export function applyMood(name){if(!MOODS[name])return;Object.assign(P,MOODS[name]);delete P.label;P.mood=name}
/** @param {Record<string, number>} st one of the STYLE_ presets */
function applyStyle(st){Object.assign(P,st);resetTAA();setTexFilter(!!P.smoothTex);setRes(P.res);syncAll();toast('Render style applied')}

export function initControls(){
  const ctl=byId('controls');
  ctl.innerHTML=GROUPS.map(g=>`<details${g.open?' open':''}><summary>${g.name}</summary>${g.items.map(it=>{
    if(it.type==='button')return `<div class="btns"><button id="${it.id}">${it.label}</button></div>`;
    const id='p-'+it.k;
    if(it.type==='select')return `<div class="row"><label for="${id}">${it.label}</label><select id="${id}" data-k="${it.k}">${(it.opts??[]).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></div>`;
    if(it.type==='color')return `<div class="row"><label for="${id}">${it.label}</label><input type="color" id="${id}" data-k="${it.k}"></div>`;
    return `<div class="row"><label for="${id}">${it.label}<b id="v-${it.k}"></b></label><input type="range" id="${id}" data-k="${it.k}" min="${it.min}" max="${it.max}" step="${it.step}"></div>`;
  }).join('')}${g.note?`<p class="note">${g.note}</p>`:''}</details>`).join('');
  ctl.addEventListener('input',e=>{
    const el=/** @type {HTMLInputElement} */(e.target), k=el.dataset.k;if(!k)return;const it=ITEMS[k];
    P[k]=it.type==='color'||k==='mood'?el.value:+el.value; syncControl(k);
    if(k==='res')setRes(P.res);
    if(k==='smoothTex'){setTexFilter(!!P.smoothTex);fit()}
    if(k==='mood'){applyMood(P.mood);syncAll()}
    if(k==='loop'||k==='fps'){transport.t=transport.t%P.loop;updateTime()}
  });
  byId('stylePS4').onclick=()=>applyStyle(STYLE_PS4); byId('stylePS4Lite').onclick=()=>applyStyle(STYLE_PS4_LITE); byId('stylePS3').onclick=()=>applyStyle(STYLE_PS3); byId('stylePS2').onclick=()=>applyStyle(STYLE_PS2);
  byId('sunToView').onclick=()=>{const f=new THREE.Vector3();cam.getWorldDirection(f);P.sunAz=Math.round(((Math.atan2(f.z,f.x)/D2R)+360)%360);syncControl('sunAz');toast('Sun moved into view')};
}
