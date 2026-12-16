// Copy and paste: the settings and camera as JSON.
// Moved from the prototype script (PLAN step 1.8).

import { DEFAULTS, P } from '../core/params.js';
import { cam, VIEW } from '../render/camera.js';
import { setTexFilter } from '../render/renderer.js';
import { byId } from './dom.js';
import { toast } from './toast.js';
import { setRes } from './view.js';
import { syncAll } from './controls.js';

/** The camera, rounded, as saved shots and copied settings store it. */
export function cameraPose(){return {p:cam.position.toArray().map(v=>+v.toFixed(2)),yaw:+VIEW.yaw.toFixed(4),pitch:+VIEW.pitch.toFixed(4)}}

export function initShare(){
  const pasteBox=/** @type {HTMLTextAreaElement} */(byId('pasteBox'));
  byId('copyLook').onclick=async()=>{
    const data=JSON.stringify({settings:P,camera:cameraPose()},null,1);
    try{await navigator.clipboard.writeText(data);toast('Settings copied')}catch(e){pasteBox.value=data;/** @type {HTMLDetailsElement} */(pasteBox.closest('details')).open=true;toast('Copy blocked: settings placed in the paste box')}
  };
  byId('applyPaste').onclick=()=>{
    try{const o=JSON.parse(pasteBox.value);const s=o.settings||o;
      for(const k of Object.keys(DEFAULTS)) if(k in s && typeof s[k]===typeof DEFAULTS[k]) P[k]=s[k];
      if(o.camera){cam.position.set(.../** @type {[number,number,number]} */(o.camera.p));VIEW.yaw=o.camera.yaw;VIEW.pitch=o.camera.pitch}
      setTexFilter(!!P.smoothTex);setRes(P.res);syncAll();toast('Settings applied')}catch(e){toast('That doesn’t look like copied settings')}
  };
}
