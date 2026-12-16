// The WebGL renderer, the render size and every full-screen render target.
// main.js calls initRenderer() once, after makeTextures(). Live bindings: importers see the values.
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { ALLTEX, NRMTEX } from '../textures/pixels.js';

/** @type {THREE.WebGLRenderer} */ export let renderer;
/** Half-float render targets are available (HDR scene and post). */ export let HF=false;
/** @type {THREE.TextureDataType} */ let RT_TYPE=THREE.UnsignedByteType;
let MAX_ANISO=1;
/** Render size in pixels (16:9). Change it with resize() in frame.js. */
export let W=1280, H=720;
const LIN={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter};
/** @param {number} d divisor of the render size @param {THREE.TextureDataType} [type] */
const mkT=(d,type=RT_TYPE)=>new THREE.WebGLRenderTarget(Math.max(1,(W/d)|0),Math.max(1,(H/d)|0),{...LIN,type,depthBuffer:false});

/** @typedef {THREE.WebGLRenderTarget} RT */
/** @type {RT} HDR scene colour (mipmapped, for rough reflections) and depth */ export let rt;
/** @type {RT} bloom: bright pass (1/4) */ export let rtBright;
/** @type {RT} bloom ping-pong, 1/4 */ export let rtA;
/** @type {RT} bloom ping-pong, 1/4 (level 1 result) */ export let rtB;
/** @type {RT} bloom ping-pong, 1/8 */ export let rtC;
/** @type {RT} bloom ping-pong, 1/8 (level 2 result) */ export let rtD;
/** @type {RT} SSAO, 1/2 */ export let rtAO;
/** @type {RT} SSAO blur, 1/2 */ export let rtAO2;
/** @type {RT} contact shadows and AO proxies: light kept (r), 1/2 */ export let rtCS;
/** @type {RT} contact shadow blur, 1/2 */ export let rtCS2;
/** @type {RT} composited, tone-mapped LDR frame */ export let rtLDR;
/** @type {RT} SSR, 1/2 */ export let rtSSR;
/** @type {RT} SSR blur, 1/2 */ export let rtSSR2;
/** @type {RT} volumetric light, 1/2 */ export let rtVol;
/** @type {RT} volumetric blur, 1/2 */ export let rtVol2;
/** @type {RT} SSR, 1/4 (PS4 lite, live only) */ export let rtSSRq;
/** @type {RT} SSR blur, 1/4 */ export let rtSSRq2;
/** @type {RT} volumetric light, 1/4 (PS4 lite, live only) */ export let rtVolq;
/** @type {RT} volumetric blur, 1/4 */ export let rtVolq2;
/** @type {RT} depth of field: the composited HDR frame before tone mapping */ export let rtHDR;
/** @type {RT} depth of field: half-res colour (rgb) and signed circle of confusion (a) */ export let rtDofA;
/** @type {RT} depth of field: half-res bokeh gather */ export let rtDofB;
/** @type {RT} focus on click: one pixel, the packed depth under the pointer */ export let rtPick;
/** @type {RT[]} TAA history, ping-pong */ export let rtHist;
/** @type {RT} export sub-frame accumulation */ export let rtAcc;

/**
 * Make the renderer and the render targets. Call once, after makeTextures().
 * @param {HTMLCanvasElement} canvas
 */
export function initRenderer(canvas){
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.autoClear=true;renderer.info.autoReset=false;
  HF=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  RT_TYPE=HF?THREE.HalfFloatType:THREE.UnsignedByteType; MAX_ANISO=renderer.capabilities.getMaxAnisotropy();
  rt=new THREE.WebGLRenderTarget(W,H,{...LIN,type:RT_TYPE,depthBuffer:true});
  rt.depthTexture=new THREE.DepthTexture(W,H);rt.depthTexture.type=THREE.UnsignedIntType;
  rtBright=mkT(4); rtA=mkT(4); rtB=mkT(4); rtC=mkT(8); rtD=mkT(8); rtAO=mkT(2,THREE.UnsignedByteType); rtAO2=mkT(2,THREE.UnsignedByteType); rtLDR=mkT(1,THREE.UnsignedByteType);
  rt.texture.generateMipmaps=true; rt.texture.minFilter=THREE.LinearMipmapLinearFilter;   // mip chain = blurred copies for rough reflections
  for(const n of NRMTEX)n.anisotropy=Math.min(8,MAX_ANISO);
  rtSSR=mkT(2); rtSSR2=mkT(2); rtVol=mkT(2); rtVol2=mkT(2); rtHist=[mkT(1),mkT(1)]; rtAcc=mkT(1);
  rtSSRq=mkT(4); rtSSRq2=mkT(4); rtVolq=mkT(4); rtVolq2=mkT(4);
  rtHDR=mkT(1); rtDofA=mkT(2); rtDofB=mkT(2); rtCS=mkT(2,THREE.UnsignedByteType); rtCS2=mkT(2,THREE.UnsignedByteType);
  rtPick=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,type:THREE.UnsignedByteType,depthBuffer:false});
}

/** Smooth (mipmapped, anisotropic) or pixel (nearest) filtering for every texture not marked `keep`. @param {boolean} smooth */
export function setTexFilter(smooth){for(const t of ALLTEX){if(t.userData.keep)continue;t.magFilter=smooth?THREE.LinearFilter:THREE.NearestFilter;t.minFilter=smooth?THREE.LinearMipmapLinearFilter:THREE.NearestFilter;t.anisotropy=smooth?Math.min(8,MAX_ANISO):1;t.needsUpdate=true}}

/** Set the render size from a height (16:9, even width) and resize every target. @param {number|string} h */
export function sizeTargets(h){
  H=+h; W=Math.round(H*16/9/2)*2; rt.setSize(W,H);
  for(const [q,d] of /** @type {[RT,number][]} */ ([[rtBright,4],[rtA,4],[rtB,4],[rtC,8],[rtD,8],[rtAO,2],[rtAO2,2],[rtLDR,1],[rtSSR,2],[rtSSR2,2],[rtVol,2],[rtVol2,2],[rtHist[0],1],[rtHist[1],1],[rtAcc,1],[rtSSRq,4],[rtSSRq2,4],[rtVolq,4],[rtVolq2,4],[rtHDR,1],[rtDofA,2],[rtDofB,2],[rtCS,2],[rtCS2,2]]))q.setSize(Math.max(1,(W/d)|0),Math.max(1,(H/d)|0));
}
