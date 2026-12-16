import * as THREE from 'three';
import { mulberry } from '../core/rng.js';

/** The texture generators' random stream. They draw from it in a fixed order, so the textures are the same on every load. */
export const RNG=mulberry(1337);
const cl = (/** @type {number} */ v) => v<0?0:v>255?255:v|0;
/** @type {THREE.DataTexture[]} */
export const ALLTEX=[];
/** @type {THREE.DataTexture[]} */
export const NRMTEX=[];
const SC=2;   // every generated texture (for the smooth / pixel filtering switch); SC = canvas sign supersampling
/** @typedef {ArrayLike<number>} RGB red, green, blue in 0..255 (clamped when written) */
/** An RGBA pixel buffer that wraps at its edges, turned into a repeating DataTexture by `tex()`. */
export class PB{
  /** @param {number} w @param {number} h */
  constructor(w,h){this.w=w;this.h=h;this.d=new Uint8Array(w*h*4)}
  /** @param {number} x @param {number} y */
  i(x,y){x=((x%this.w)+this.w)%this.w;y=((y%this.h)+this.h)%this.h;return(y*this.w+x)*4}
  /** @param {number} x @param {number} y @param {RGB} c @param {number} [a] */
  px(x,y,c,a=255){const i=this.i(x|0,y|0),d=this.d;d[i]=cl(c[0]);d[i+1]=cl(c[1]);d[i+2]=cl(c[2]);d[i+3]=a}
  /** @param {number} x @param {number} y */
  get(x,y){const i=this.i(x|0,y|0);return[this.d[i],this.d[i+1],this.d[i+2]]}
  /** @param {number} x @param {number} y @param {number} v */
  add(x,y,v){const c=this.get(x,y);this.px(x,y,[c[0]+v,c[1]+v,c[2]+v])}
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {RGB} c @param {number} [v] noise @param {number} [a] */
  rect(x,y,w,h,c,v=0,a=255){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const n=(RNG()-.5)*v;this.px(i,j,[c[0]+n,c[1]+n,c[2]+n],a)}}
  /** @param {RGB} c @param {number} v noise */
  fill(c,v){this.rect(0,0,this.w,this.h,c,v)}
  /** @param {number} cx @param {number} cy @param {number} rad @param {RGB} c @param {number} [a] */
  circ(cx,cy,rad,c,a=255){for(let j=-rad;j<=rad;j++)for(let i=-rad;i<=rad;i++)if(i*i+j*j<=rad*rad+rad*.5)this.px(cx+i,cy+j,c,a)}
  /** @param {number} cx @param {number} cy @param {number} rad @param {number} v */
  blot(cx,cy,rad,v){for(let j=-rad;j<=rad;j++)for(let i=-rad;i<=rad;i++)if(i*i+j*j<=rad*rad)this.add(cx+i,cy+j,v)}
  tex(){const t=new THREE.DataTexture(this.d,this.w,this.h,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.needsUpdate=true;ALLTEX.push(t);return t}
}
/**
 * Draw with the 2D canvas at SC× supersampling, then copy the pixels into a texture.
 * @param {number} w @param {number} h size in canvas units
 * @param {(g: CanvasRenderingContext2D, w: number, h: number) => void} draw
 * @param {boolean} [alpha] keep the canvas alpha (otherwise opaque)
 */
export function cv(w,h,draw,alpha=false){
  const W2=w*SC,H2=h*SC,c=document.createElement('canvas');c.width=W2;c.height=H2;const g=/** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));g.scale(SC,SC);draw(g,w,h);
  const im=g.getImageData(0,0,W2,H2).data,pb=new PB(W2,H2);
  for(let y=0;y<H2;y++)for(let x=0;x<W2;x++){const s=((H2-1-y)*W2+x)*4;pb.px(x,y,[im[s],im[s+1],im[s+2]],alpha?im[s+3]:255)}
  return pb.tex();
}
