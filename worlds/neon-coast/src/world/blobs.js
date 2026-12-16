// Blob shadows under props, cars and palms. With contact shadows on, the ones whose object has an AO proxy fade out within 25–40 m of the camera
// (the AO proxies reach about 50 m), so far objects keep their blobs.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL } from '../materials/chunks.js';
import { keepAlpha } from '../materials/factory.js';
import { TX, root } from './refs.js';
import { rq } from './batch.js';
import { terrH } from './terrain.js';

/* ---------------- blob shadows ---------------- */
/** @type {import('./batch.js').Raw} */
const BL={pos:[],nor:[],uv:[],tw:[]};
/** Per vertex: 1 = the blob fades out while contact shadows are on (its object has an AO proxy), 0 = it stays. */
const FD=/** @type {number[]} */ ([]);
/** @param {number} x @param {number} z @param {number} rx @param {number} rz @param {number} [y] ground height (default: the terrain) @param {boolean} [keep] stays with contact shadows on (a canopy shadow, not a contact one) */
export function blob(x,z,rx,rz,y,keep=false){y=(y??terrH(x,z))+0.05;rq(BL,[x-rx,y,z-rz],[x+rx,y,z-rz],[x+rx,y,z+rz],[x-rx,y,z+rz],[0,1,0],[0,0],[1,0],[1,1],[0,1]);for(let i=0;i<6;i++)FD.push(keep?0:1)}
/** @type {THREE.ShaderMaterial} its shadow strength is set per frame */
export let blobMat;
/** Bakes the blob quads into one mesh (after every blob() call). */
export function flushBlobs(){
  blobMat=new THREE.ShaderMaterial({uniforms:{...G,uMap:{value:TX.blob},uShadow:{value:0.65},uFade:{value:0}},
    vertexShader:LIGHT_GLSL+`attribute float aFade; varying vec2 vUv; varying vec3 vWP; varying float vFade; void main(){ vUv=uv; vFade=aFade; vec4 wp=modelMatrix*vec4(position,1.); vWP=wp.xyz; gl_Position=psxSnap(projectionMatrix*viewMatrix*wp);} `,
    fragmentShader:LIGHT_GLSL+`uniform sampler2D uMap; uniform float uShadow,uFade; varying vec2 vUv; varying vec3 vWP; varying float vFade; void main(){ float dc=length(cameraPosition-vWP), f=fogAmt(dc,vWP.y); gl_FragColor=vec4(0.,0.,0.,texture2D(uMap,vUv).a*uShadow*(uFade>0.?1.-vFade*uFade*(1.-smoothstep(25.,40.,dc)):1.)*(1.-f)*0.85);} `});
  keepAlpha(blobMat); blobMat.polygonOffset=true; blobMat.polygonOffsetFactor=-2; blobMat.polygonOffsetUnits=-6;
  {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(BL.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(BL.nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(BL.uv,2));g.setAttribute('aFade',new THREE.Float32BufferAttribute(FD,1));const m=new THREE.Mesh(g,blobMat);m.renderOrder=1;root.add(m)}
}
