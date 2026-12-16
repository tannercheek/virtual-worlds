// The on-screen canvas: the render size, and fitting it into the page.
// Moved verbatim from the prototype script (PLAN step 1.8). Rendering itself is in render/frame.js.

import { P } from '../core/params.js';
import { W, H } from '../render/renderer.js';
import { resize } from '../render/frame.js';
import { byId } from './dom.js';

export const canvas=/** @type {HTMLCanvasElement} */(byId('c'));
export const view=byId('view');

/** Change the render size (height) and refit the canvas. @param {number|string} h */
export function setRes(h){resize(h);fit()}
export function fit(){
  const vw=view.clientWidth, vh=view.clientHeight; let s=Math.min(vw/W,vh/H);
  if(!P.smoothTex&&s>=2&&Math.floor(s)/s>0.82)s=Math.floor(s);
  canvas.style.width=Math.floor(W*s)+'px'; canvas.style.height=Math.floor(H*s)+'px'; canvas.style.imageRendering=P.smoothTex?'auto':'pixelated';
}
export function initView(){new ResizeObserver(fit).observe(view)}
