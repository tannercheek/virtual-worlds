// Weather particles: rain streaks and dust motes in a box that follows the camera, all periodic in the loop.
// Dry boxes (the interiors and covered spots) hide them. Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { mulberry } from '../core/rng.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL } from '../materials/chunks.js';
import { keepAlpha } from '../materials/factory.js';
import { NOSHADOW, scene } from './refs.js';

const DRY=[[0.6,19.8,-75.6,8.9,23.25,-70.4],[-6,0,52,7.05,3.8,62],[-46,0,-18,-21,15.75,12],[133,2.3,48.6,141,6.4,56.4],[-6,0,126,7.05,3.6,138],[-1.9,19.8,-73.4,0.6,22.7,-70.5]];
const dryMin=DRY.map(d=>new THREE.Vector3(d[0],d[1],d[2])), dryMax=DRY.map(d=>new THREE.Vector3(d[3],d[4],d[5]));
const PART_GLSL=`uniform vec3 uCenter; uniform vec3 uBox; uniform vec3 uDryMin[6]; uniform vec3 uDryMax[6];
bool isDry(vec3 p){ for(int i=0;i<6;i++){ if(all(greaterThan(p,uDryMin[i]))&&all(lessThan(p,uDryMax[i]))) return true; } return false; }
float wrapC(float s,float c,float b){ return c+mod(s*b-c,b)-b*0.5; }`;
const RMAX=14000, DMAX=5000;
/** @type {THREE.BufferGeometry} */ let rainGeo;
/** @type {THREE.ShaderMaterial} */ let rainMat;
/** @type {THREE.Mesh} */ let rain;
/** @type {THREE.BufferGeometry} */ let dustGeo;
/** @type {THREE.ShaderMaterial} */ let dustMat;
/** @type {THREE.Points} */ let dust;

/** Adds the rain and dust particles to the scene. */
export function buildWeather(){
  // rain as thin camera-facing streak quads (lines are 1 px at any resolution)
  const rs=mulberry(55), rainSeed=new Float32Array(RMAX*6*4), rainCorner=new Float32Array(RMAX*6*2), CORN=[[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]];
  for(let i=0;i<RMAX;i++){const a=[rs(),rs(),rs(),rs()<.5?0:1];for(let e=0;e<6;e++){rainSeed.set(a,(i*6+e)*4);rainCorner.set(CORN[e],(i*6+e)*2)}}
  rainGeo=new THREE.BufferGeometry(); rainGeo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(RMAX*6*3),3));
  rainGeo.setAttribute('aSeed',new THREE.BufferAttribute(rainSeed,4)); rainGeo.setAttribute('aCorner',new THREE.BufferAttribute(rainCorner,2));
  rainMat=new THREE.ShaderMaterial({uniforms:{...G,uCenter:{value:new THREE.Vector3()},uBox:{value:new THREE.Vector3(44,28,44)},uDryMin:{value:dryMin},uDryMax:{value:dryMax},uWindX:{value:0},uN:{value:3},uLen:{value:0.75},uAlpha:{value:0.55},uPxW:{value:0.001}},
    vertexShader:LIGHT_GLSL+PART_GLSL+`attribute vec4 aSeed; attribute vec2 aCorner; uniform float uN; uniform float uLen; uniform float uWindX; uniform float uPxW; varying vec3 vC; varying float vFog; varying vec3 vD; varying float vA;
    void main(){ float n=uN+aSeed.w; float s=fract(uT*n+aSeed.z);
      float x=wrapC(aSeed.x,uCenter.x,uBox.x), z=wrapC(aSeed.y,uCenter.z,uBox.z);
      vec3 D=vec3(uWindDir.x*uWindX*uBox.y*0.3,-uBox.y,uWindDir.z*uWindX*uBox.y*0.3); vec3 Dn=normalize(D);
      vec3 head=vec3(x,uCenter.y+uBox.y*0.5,z)-D*0.5+s*D; vec3 p=head-Dn*aCorner.y*uLen;
      float d=length(cameraPosition-p); vec3 sd=normalize(cross(Dn,normalize(cameraPosition-p)));
      p+=sd*aCorner.x*max(0.004,d*uPxW*0.6);
      vec3 L=uAmbient*0.8+uKeyCol*0.2+omniLights(head)*1.7; vC=vec3(0.62,0.66,0.72)*L+hazeCol(normalize(p-cameraPosition))*0.3;
      vA=mix(1.,0.15,aCorner.y)*(1.-abs(aCorner.x)*0.35);
      vec4 mv=viewMatrix*vec4(p,1.); vFog=fogAmt(length(mv.xyz),p.y); vD=normalize(p-cameraPosition);
      gl_Position=isDry(head)?vec4(2.,2.,2.,1.):psxSnap(projectionMatrix*mv); }`,
    fragmentShader:LIGHT_GLSL+`uniform float uAlpha; varying vec3 vC; varying float vFog; varying vec3 vD; varying float vA; void main(){ gl_FragColor=vec4(mix(vC,hazeCol(vD),vFog),uAlpha*vA*(1.-vFog*0.6)); }`,side:THREE.DoubleSide});
  keepAlpha(rainMat);
  rain=new THREE.Mesh(rainGeo,rainMat); rain.frustumCulled=false; rain.renderOrder=3; scene.add(rain); NOSHADOW.push(rain);
  const ds=mulberry(66), dustSeed=new Float32Array(DMAX*4); for(let i=0;i<DMAX;i++)dustSeed.set([ds(),ds(),ds(),ds()],i*4);
  dustGeo=new THREE.BufferGeometry(); dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(DMAX*3),3)); dustGeo.setAttribute('aSeed',new THREE.BufferAttribute(dustSeed,4));
  dustMat=new THREE.ShaderMaterial({uniforms:{...G,uCenter:{value:new THREE.Vector3()},uBox:{value:new THREE.Vector3(36,14,36)},uDryMin:{value:dryMin},uDryMax:{value:dryMax},uDist:{value:6},uK:{value:2}},
    vertexShader:LIGHT_GLSL+PART_GLSL+`attribute vec4 aSeed; uniform float uDist; uniform float uK; varying vec3 vC; varying float vFog; varying float vA; varying vec3 vD;
    void main(){ float n=1.+floor(aSeed.w*2.); float s=fract(uT*n+aSeed.z); float a=6.2831853*uT;
      vec3 b=vec3(wrapC(aSeed.x,uCenter.x,uBox.x),uCenter.y-uBox.y*0.5+fract(aSeed.w*7.31+aSeed.x*3.1)*uBox.y,wrapC(aSeed.y,uCenter.z,uBox.z));
      vec3 p=b+uWindDir*(s-0.5)*uDist*(0.5+uWind)+vec3(sin(a*uK+aSeed.z*6.28)*0.4,sin(a*(uK+1.)+aSeed.w*6.28)*0.25,cos(a*uK+aSeed.w*6.28)*0.4);
      vA=smoothstep(0.,0.15,s)*(1.-smoothstep(0.85,1.,s));
      vC=vec3(1.,0.88,0.7)*(uAmbient*0.9+uKeyCol*0.6+omniLights(p)*1.5);
      vec4 mv=viewMatrix*vec4(p,1.); vFog=fogAmt(length(mv.xyz),p.y); vD=normalize(p-cameraPosition);
      gl_PointSize=clamp(uRes.y*0.008/max(-mv.z,0.1),1.,3.); gl_Position=isDry(p)?vec4(2.,2.,2.,1.):psxSnap(projectionMatrix*mv); }`,
    fragmentShader:LIGHT_GLSL+`varying vec3 vC; varying float vFog; varying float vA; varying vec3 vD; void main(){ gl_FragColor=vec4(mix(vC,hazeCol(vD),vFog),vA*(1.-vFog*0.5)*0.8); }`});
  keepAlpha(dustMat);
  dust=new THREE.Points(dustGeo,dustMat); dust.frustumCulled=false; dust.renderOrder=3; scene.add(dust); NOSHADOW.push(dust);
}

/**
 * Per frame: centre the boxes on the camera, set fall rates (whole cycles per loop) and how many particles draw.
 * @param {THREE.Vector3} c camera position
 * @param {number} H render height in pixels (rain streak width)
 */
export function updateWeather(c,H){
  const L=P.loop;
  rainMat.uniforms.uCenter.value.copy(c); rainMat.uniforms.uN.value=Math.max(1,Math.round(L*9.5/28)); rainMat.uniforms.uWindX.value=P.wind*0.6; rainMat.uniforms.uPxW.value=2*G.uTanHalf.value/H;
  rain.visible=P.rain>0.001; rainGeo.setDrawRange(0,Math.round(P.rain*RMAX)*6);
  dustMat.uniforms.uCenter.value.copy(c); dustMat.uniforms.uDist.value=Math.min(11,1.1*L); dustMat.uniforms.uK.value=Math.max(1,Math.round(L*0.3));
  dust.visible=P.dust>0.001; dustGeo.setDrawRange(0,Math.round(P.dust*DMAX));
}
