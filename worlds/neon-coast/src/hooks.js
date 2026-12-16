// The test harness hooks: window.__city, __cityDbg and __cityStats. Their shape is fixed (PLAN ground rule 3).
// Moved verbatim from the prototype script (PLAN step 1.8).

import * as THREE from 'three';
import { P } from './core/params.js';
import { G } from './core/uniforms.js';
import { LIGHTS, ILIGHTS, HALOS } from './lights/registry.js';
import { setTexFilter, renderer, HF, W, H, rt, rtLDR, rtVol, rtSSR, rtAO, rtHDR, rtDofA, rtDofB, rtCS } from './render/renderer.js';
import { SHADOW_SIZE } from './render/shadows.js';
import { PU, volMat, ssrMat, compMat } from './render/post.js';
import { renderAt } from './render/frame.js';
import { SHOTS, setShot } from './ui/shots.js';
import { applyMood, syncAll } from './ui/controls.js';
import { setRes } from './ui/view.js';
import { move } from './ui/camera-input.js';
import { transport, togglePlay } from './ui/transport.js';

/** A render target as a PNG data URL. @param {THREE.WebGLRenderTarget} t */
function png(t){const w=t.width,h=t.height,u=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(t,0,0,w,h,u);const c=document.createElement('canvas');c.width=w;c.height=h;const g=/** @type {CanvasRenderingContext2D} */(c.getContext('2d')),im=g.createImageData(w,h);for(let y=0;y<h;y++)im.data.set(u.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);g.putImageData(im,0,0);return c.toDataURL()}
/** Average and maximum of each channel of a render target. @param {THREE.WebGLRenderTarget} t */
function read(t){const w=t.width,h=t.height,hf=t.texture.type===THREE.HalfFloatType,raw=hf?new Uint16Array(w*h*4):new Uint8Array(w*h*4);renderer.readRenderTargetPixels(t,0,0,w,h,raw);const b=hf?Float32Array.from(raw,THREE.DataUtils.fromHalfFloat):Float32Array.from(raw,v=>v/255);let s=[0,0,0,0],mx=[0,0,0,0];for(let i=0;i<w*h;i++)for(let c=0;c<4;c++){const v=b[i*4+c];s[c]+=v;mx[c]=Math.max(mx[c],v)}return {avg:s.map(v=>v/(w*h)),max:mx,w,h}}

/** Install after the renderer, the world and the UI exist. */
export function installHooks(){
  window.__city={
    setShot:i=>setShot(SHOTS[i]),
    set:o=>{if(o.mood)applyMood(o.mood);const r={...o};delete r.mood;Object.assign(P,r);setTexFilter(!!P.smoothTex);setRes(P.res);syncAll()},
    render:(t01,i)=>{move(0);renderAt(t01,i||0,P.exportAA)},
    renderLive:(t01,n)=>{move(0);for(let k=0;k<(n||1);k++)renderAt(t01,0)},
    pause:()=>{if(transport.playing)togglePlay()},
    SHOTS,
  };
  window.__cityDbg={rtLDR,png,renderer,rtVol,rtSSR,rtAO,rt,volMat,ssrMat,compMat,G,P,PU,read,rtHDR,rtDofA,rtDofB,rtCS};
  window.__cityStats=()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles,halfFloat:HF,lights:LIGHTS.length,interiorLights:ILIGHTS.length,halos:HALOS.length,res:[W,H],shadows:G.uShadowOn.value,cascades:G.uCasN.value,shadowSize:SHADOW_SIZE,pbr:P.pbr,ssr:P.ssr,vol:P.volQ,taa:P.taa,exportAA:P.exportAA});
}
