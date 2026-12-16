// Bulbs (chase, twinkle, aircraft blink) and the soft halo sprites around them and around registry lights.
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { cyc } from '../core/clock.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL } from '../materials/chunks.js';
import { keepAlpha } from '../materials/factory.js';
import { NOSHADOW, root } from '../world/refs.js';
import { BU, HALOS } from './registry.js';

// bulbs: chase, twinkle, aircraft blink, each with a soft halo sprite
const BULB_VS=LIGHT_GLSL+`attribute vec3 aCol; attribute vec4 aMode; attribute float aSize; uniform vec4 uGroupK; uniform vec3 uBK; uniform float uTanHalf; uniform float uHaloK; varying vec3 vC; varying float vFog; varying vec3 vD;
  void main(){ float m=aMode.x,k=1.;
    if(m>0.5&&m<1.5) k=0.78+0.22*sin(6.2831853*(uT*uBK.x+aMode.y));
    else if(m>1.5&&m<2.5) k=fract(aMode.y/aMode.z-uT*uBK.y)<0.34?1.:0.1;
    else if(m>2.5) k=fract(uT*uBK.z+aMode.y)<0.12?1.:0.;
    float g=aMode.w; float gk=g<0.5?uGroupK.x:g<1.5?uGroupK.y:g<2.5?uGroupK.z:uGroupK.w;
    vec4 mv=viewMatrix*vec4(position,1.); float d=length(mv.xyz); vFog=fogAmt(d,position.y); vD=normalize(position-cameraPosition);
    #ifdef HALO
    vC=aCol*k*gk*0.5*uHaloK; mv.xyz*=max(d-0.5,0.05)/d; gl_PointSize=(k*gk*uHaloK>0.01)?clamp(aSize*5.*uRes.y/(d*uTanHalf*2.),2.,320.):0.; gl_Position=projectionMatrix*mv;
    #else
    vC=aCol*k*gk*2.6; gl_PointSize=(k*gk>0.01)?clamp(aSize*uRes.y/(d*uTanHalf*2.),1.,12.):0.; gl_Position=psxSnap(projectionMatrix*mv);
    #endif
  }`;
/** Fragment shader of every halo sprite (bulbs, lights, traffic): a soft round falloff, drawn additively. */
export const HALO_FS=LIGHT_GLSL+`varying vec3 vC; varying float vFog; varying vec3 vD; void main(){ float r=length(gl_PointCoord-0.5)*2.; if(r>1.) discard; float a=(exp(-r*r*7.)*0.8+exp(-r*r*2.2)*0.35)*(1.-r*r); gl_FragColor=vec4(vC*a*(1.-vFog*0.8),0.);} `;
/** Halo strength, one uniform shared by the bulb, light and traffic halos. Set each frame from `P.halos`. */
export const HALO_K={value:0.7};
/** @type {Record<string, THREE.IUniform>} */ let bulbU;
/** @type {THREE.BufferGeometry} */ let haloGeo;
/** @type {Float32Array} */ let haloCol;

/** Adds the bulbs, their halos and the light halos to the world. Call after buildWorld(), which fills BU and HALOS. */
export function buildHalos(){
  bulbU={...G,uGroupK:{value:new THREE.Vector4(1,1,1,1)},uBK:{value:new THREE.Vector3(1,1,1)},uHaloK:HALO_K};
  const bulbMat=new THREE.ShaderMaterial({uniforms:bulbU,vertexShader:BULB_VS,fragmentShader:LIGHT_GLSL+`varying vec3 vC; varying float vFog; varying vec3 vD; void main(){ if(length(gl_PointCoord-0.5)>0.5) discard; gl_FragColor=vec4(mix(vC,hazeCol(vD),vFog),0.);} `});
  const bulbHaloMat=keepAlpha(new THREE.ShaderMaterial({uniforms:bulbU,vertexShader:BULB_VS,fragmentShader:HALO_FS,defines:{HALO:''}}),true);
  {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(BU.pos,3));g.setAttribute('aCol',new THREE.Float32BufferAttribute(BU.col,3));
   g.setAttribute('aMode',new THREE.Float32BufferAttribute(BU.mode,4));g.setAttribute('aSize',new THREE.Float32BufferAttribute(BU.size,1));
   const p=new THREE.Points(g,bulbMat);p.frustumCulled=false;root.add(p);const ph=new THREE.Points(g,bulbHaloMat);ph.frustumCulled=false;ph.renderOrder=5;root.add(ph);NOSHADOW.push(p,ph)}
  // halos that follow registry lights (streetlight heads, globes, lamps, headlights)
  haloGeo=new THREE.BufferGeometry(); haloCol=new Float32Array(HALOS.length*3);
  haloGeo.setAttribute('position',new THREE.Float32BufferAttribute(HALOS.flatMap(h=>[h.x,h.y,h.z]),3)); haloGeo.setAttribute('aCol',new THREE.BufferAttribute(haloCol,3));
  haloGeo.setAttribute('aSize',new THREE.Float32BufferAttribute(HALOS.map(h=>h.size),1));
  const haloMat=keepAlpha(new THREE.ShaderMaterial({uniforms:{...G,uHaloK:HALO_K},vertexShader:LIGHT_GLSL+`attribute vec3 aCol; attribute float aSize; uniform float uTanHalf; uniform float uHaloK; varying vec3 vC; varying float vFog; varying vec3 vD;
    void main(){ vec4 mv=viewMatrix*vec4(position,1.); float d=length(mv.xyz); vFog=fogAmt(d,position.y); vD=vec3(0.); vC=aCol*uHaloK; mv.xyz*=max(d-0.6,0.05)/d;
      gl_PointSize=clamp(aSize*uRes.y/(d*uTanHalf*2.),2.,420.); gl_Position=projectionMatrix*mv; }`,fragmentShader:HALO_FS}),true);
  const haloPts=new THREE.Points(haloGeo,haloMat); haloPts.frustumCulled=false; haloPts.renderOrder=5; root.add(haloPts); NOSHADOW.push(haloPts);
}

/** Per frame: halo colours follow their lights (call after updateLights), then the bulb groups and blink rates. */
export function updateHalos(){
  for(let i=0;i<HALOS.length;i++){const h=HALOS[i],c=h.l.cur,k=h.k*0.85;haloCol[i*3]=c.r*k;haloCol[i*3+1]=c.g*k;haloCol[i*3+2]=c.b*k}haloGeo.attributes.aCol.needsUpdate=true;
  HALO_K.value=P.halos;
  bulbU.uGroupK.value.set(P.lamp,P.neon,1,P.lamp); bulbU.uBK.value.set(cyc(0.6),cyc(2.2),cyc(0.8));
}
