// The output picture: its size, and copying a rendered frame into it at that size.
// Moved verbatim from the prototype script (PLAN step 1.8).

import { P } from '../core/params.js';
import { H } from '../render/renderer.js';
import { canvas, setRes } from '../ui/view.js';

export const oc=document.createElement('canvas');
const octx=/** @type {CanvasRenderingContext2D} */(oc.getContext('2d'));
/** @returns {[number, number]} */
export function outSize(){const oh=P.out||H;return [Math.round(oh*16/9/2)*2,oh]}
// sharp exports render at the output size (2x for supersampling), pixel exports upscale the preview
function renderHeight(){return P.exportMode===0&&P.out?Math.min(2160,P.out*(P.ssaa&&P.out<=1080?2:1)):H}
/** Run fn with the renderer at export size, then put the preview size back. @param {()=>Promise<void>} fn */
export async function atExportRes(fn){const prev=H,target=renderHeight();if(target!==H)setRes(target);try{return await fn()}finally{if(H!==prev)setRes(prev)}}
export function drawOut(){const [ow,oh]=outSize();if(oc.width!==ow||oc.height!==oh){oc.width=ow;oc.height=oh}octx.imageSmoothingEnabled=P.exportMode===0;octx.imageSmoothingQuality='high';octx.drawImage(canvas,0,0,ow,oh)}
/** @returns {Promise<Blob>} */
export const toBlob=()=>new Promise(r=>oc.toBlob(b=>r(/** @type {Blob} */(b)),'image/png'));
