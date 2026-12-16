// Play, pause and scrub: the live view's position in the loop.
// Moved verbatim from the prototype script (PLAN step 1.8).

import { P } from '../core/params.js';
import { byId } from './dom.js';

/** Where the live view is in the loop (seconds), and whether it's running. The main loop advances t. */
export const transport={t:0,playing:true};

const scrub=()=>/** @type {HTMLInputElement} */(byId('scrub'));
export function togglePlay(){transport.playing=!transport.playing;byId('play').textContent=transport.playing?'Pause':'Play'}
export function updateTime(){byId('time').textContent=`${transport.t.toFixed(2)} / ${P.loop.toFixed(2)} s`;scrub().value=String(Math.round(transport.t/P.loop*1000))}
export function initTransport(){
  byId('play').onclick=togglePlay;
  scrub().addEventListener('input',()=>{transport.t=Number(scrub().value)/1000*P.loop;if(transport.playing)togglePlay();updateTime()});
}
