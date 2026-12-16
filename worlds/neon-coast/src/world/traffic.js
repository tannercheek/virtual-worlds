// Causeway traffic: head and tail lights as conveyor streams on a closed path, an integer number of slots per loop.
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL } from '../materials/chunks.js';
import { keepAlpha } from '../materials/factory.js';
import { HALO_FS, HALO_K } from '../lights/halos.js';
import { NOSHADOW, root } from './refs.js';

const STREAMS=[[16,0.0],[23,0.37],[13,0.71]], PATH_L=2*(830-62);
const CAR_VS=LIGHT_GLSL+`attribute vec4 aCar; attribute float aEnd; uniform vec3 uCK; uniform float uCarK; uniform float uTanHalf; uniform float uHaloK; varying vec3 vC; varying float vFog; varying vec3 vD;
  float deck(float x){ float s=clamp((-108.-x)/722.,0.,1.); return 0.05+13.5*pow(sin(3.14159265*s),0.8); }
  void main(){ float k=aCar.x<0.5?uCK.x:aCar.x<1.5?uCK.y:uCK.z; float u=fract((aCar.y+uT*k)/aCar.z+aCar.w);
    float west=step(u,0.5); float s=west>0.5?u*2.:(u-0.5)*2.; float x=west>0.5?mix(-62.,-830.,s):mix(-830.,-62.,s); float dir=west>0.5?-1.:1.;
    x-=dir*aEnd*4.; vec3 p=vec3(x,deck(x)+0.95,west>0.5?58.2:61.8);
    vec3 tc=normalize(cameraPosition-p); float vis=aEnd<0.5?step(-0.15,dir*tc.x):step(-0.15,-dir*tc.x); vis*=(1.-smoothstep(-96.,-62.,x));
    vC=(aEnd<0.5?vec3(1.,0.93,0.78)*3.4:vec3(1.,0.08,0.12)*3.)*vis*uCarK;
    vec4 mv=viewMatrix*vec4(p,1.); float d=length(mv.xyz); vFog=fogAmt(d,p.y)*0.85; vD=normalize(p-cameraPosition);
    #ifdef HALO
    vC*=0.2*uHaloK; mv.xyz*=max(d-0.8,0.05)/d; gl_PointSize=vis>0.?clamp(3.4*uRes.y/(d*uTanHalf*2.),2.,200.):0.; gl_Position=projectionMatrix*mv;
    #else
    gl_PointSize=vis>0.?clamp(0.7*uRes.y/(d*uTanHalf*2.),1.5,8.):0.; gl_Position=psxSnap(projectionMatrix*mv);
    #endif
  }`;
/** @type {Record<string, THREE.IUniform>} */ let carU;

/** Adds the traffic points and their halos to the world. */
export function buildTraffic(){
  carU={...G,uCK:{value:new THREE.Vector3(1,1,1)},uCarK:{value:1},uHaloK:HALO_K};
  const carMat=new THREE.ShaderMaterial({uniforms:carU,vertexShader:CAR_VS,fragmentShader:LIGHT_GLSL+`varying vec3 vC; varying float vFog; varying vec3 vD; void main(){ if(length(gl_PointCoord-0.5)>0.5) discard; gl_FragColor=vec4(mix(vC,hazeCol(vD),vFog),0.);} `});
  const carHaloMat=keepAlpha(new THREE.ShaderMaterial({uniforms:carU,vertexShader:CAR_VS,fragmentShader:HALO_FS,defines:{HALO:''}}),true);
  {const a=/** @type {number[]} */ ([]),e=/** @type {number[]} */ ([]),pz=/** @type {number[]} */ ([]);STREAMS.forEach(([n,o],si)=>{for(let i=0;i<n;i++)for(const end of [0,1]){a.push(si,i,n,o);e.push(end);pz.push(0,0,0)}});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pz,3));g.setAttribute('aCar',new THREE.Float32BufferAttribute(a,4));g.setAttribute('aEnd',new THREE.Float32BufferAttribute(e,1));
   const p=new THREE.Points(g,carMat);p.frustumCulled=false;root.add(p);const ph=new THREE.Points(g,carHaloMat);ph.frustumCulled=false;ph.renderOrder=5;root.add(ph);NOSHADOW.push(p,ph)}
}

/** Per frame: stream speeds (whole laps per loop) and headlight strength. */
export function updateTraffic(){
  const L=P.loop;
  carU.uCK.value.set(...STREAMS.map(([n])=>Math.max(1,Math.round(25*n*L/PATH_L)))); carU.uCarK.value=0.35+0.65*Math.min(1,P.lamp);
}
