// Suggest PS4 lite when the live view is slow (PLAN step 2.1). After a few warm-up frames (the first ones pay for
// shader compiles), the next 60 frame intervals are averaged once. Over 25 ms, still on the full PS4 effects, a banner
// offers the switch. It never switches by itself; the default preset stays PS4 (decision D4, PERF.md).

import { P } from '../core/params.js';
import { byId } from './dom.js';
import { view } from './view.js';

const WARMUP=10, COUNT=60, SLOW_MS=25, GAP_MS=1000;
let n=0, sum=0, last=0, done=false;

/** Call once per live frame. @param {number} now the requestAnimationFrame time */
export function watchFrame(now){
  if(done)return;
  const dt=last?now-last:0; last=now;
  if(!dt||dt>GAP_MS)return;   // the first frame, or a gap: hidden tab or an export (the loop skips export frames)
  if(++n<=WARMUP)return;
  sum+=dt; if(n<WARMUP+COUNT)return;
  done=true;
  if(sum/COUNT>SLOW_MS&&P.pbr&&!P.lite)show(sum/COUNT);
}
/** @param {number} ms average frame interval */
function show(ms){
  const box=document.createElement('div'); box.className='suggest'; box.setAttribute('role','status');
  box.innerHTML=`<span>Frames are taking ${Math.round(ms)} ms. PS4 lite keeps the look with a lighter live preview; exports stay full quality.</span>`
    +`<div class="btns"><button id="suggestLite" class="primary">Switch to PS4 lite</button><button id="suggestKeep">Keep PS4</button></div>`;
  view.appendChild(box);
  byId('suggestLite').onclick=()=>{byId('stylePS4Lite').click();box.remove()};
  byId('suggestKeep').onclick=()=>box.remove();
}
