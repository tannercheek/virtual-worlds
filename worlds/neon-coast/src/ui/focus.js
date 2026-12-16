// Focus on click (PLAN step 2.2): the "Focus on click" button arms it, and the next click on the picture (not a drag)
// sets the focus distance to whatever is drawn there, and turns depth of field on.

import { P } from '../core/params.js';
import { depthAt } from '../render/dof.js';
import { byId } from './dom.js';
import { canvas, view } from './view.js';
import { syncControl } from './controls.js';
import { toast } from './toast.js';

let armed=false;
/** @type {{x:number,y:number}|null} */
let down=null;

export function initFocus(){
  const btn=/** @type {HTMLButtonElement} */(byId('dofPick'));
  /** @param {boolean} on */
  const arm=on=>{armed=on;btn.textContent=on?'Now click the picture':'Focus on click';canvas.style.cursor=on?'crosshair':''};
  btn.onclick=()=>arm(!armed);
  view.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY}});
  // the camera drag captures the pointer on #view, so the click lands there; a drag of more than a few pixels doesn't count
  view.addEventListener('click',e=>{
    if(!armed||!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>4)return;
    const r=canvas.getBoundingClientRect(), u=(e.clientX-r.left)/r.width, v=1-(e.clientY-r.top)/r.height;
    if(u<0||u>1||v<0||v>1)return;
    P.dofFocus=Math.min(200,Math.max(0.5,Math.round(depthAt(u,v)*10)/10)); P.dof=1;
    syncControl('dofFocus'); syncControl('dof'); arm(false); toast(`Focus at ${P.dofFocus} m`);
  });
}
