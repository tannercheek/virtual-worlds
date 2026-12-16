import * as THREE from 'three';
import { NRMTEX } from './pixels.js';

/**
 * Tangent-space normal map from a texture's luminance (Sobel on a lightly blurred height).
 * Alpha keeps the height, which the shaders use for puddles.
 * @param {{image: {width: number, height: number, data: ArrayLike<number>}}} t
 * @param {number} [str] strength
 * @param {number} [blur] box-blur passes before the Sobel
 */
export function nrm(t,str=2,blur=1){
  const w=t.image.width,h=t.image.height,d=t.image.data;let G=new Float32Array(w*h);
  for(let i=0;i<w*h;i++)G[i]=(d[i*4]*0.3+d[i*4+1]*0.5+d[i*4+2]*0.2)/255;
  for(let b=0;b<blur;b++){const O=new Float32Array(w*h);for(let y=0;y<h;y++){const y0=((y-1+h)%h)*w,y1=y*w,y2=((y+1)%h)*w;for(let x=0;x<w;x++){const x0=(x-1+w)%w,x2=(x+1)%w;
    O[y1+x]=(G[y0+x0]+G[y0+x]+G[y0+x2]+G[y1+x0]+G[y1+x]+G[y1+x2]+G[y2+x0]+G[y2+x]+G[y2+x2])/9}}G=O}
  const o=new Uint8Array(w*h*4),k=str*w/256;
  for(let y=0;y<h;y++){const y0=((y-1+h)%h)*w,y1=y*w,y2=((y+1)%h)*w;for(let x=0;x<w;x++){const x0=(x-1+w)%w,x2=(x+1)%w;
    const dx=(G[y0+x2]+2*G[y1+x2]+G[y2+x2]-G[y0+x0]-2*G[y1+x0]-G[y2+x0])/8,dy=(G[y2+x0]+2*G[y2+x]+G[y2+x2]-G[y0+x0]-2*G[y0+x]-G[y0+x2])/8;
    const nx=-dx*k,ny=-dy*k,il=1/Math.hypot(nx,ny,1),q=(y1+x)*4;o[q]=(nx*il*0.5+0.5)*255;o[q+1]=(ny*il*0.5+0.5)*255;o[q+2]=(il*0.5+0.5)*255;o[q+3]=G[y1+x]*255}}
  const n=new THREE.DataTexture(o,w,h,THREE.RGBAFormat);n.wrapS=n.wrapT=THREE.RepeatWrapping;n.magFilter=THREE.LinearFilter;n.minFilter=THREE.LinearMipmapLinearFilter;n.generateMipmaps=true;n.needsUpdate=true;NRMTEX.push(n);return n;
}
