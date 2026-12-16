// Searchlight beams from the downtown rooftops, sweeping in whole cycles per loop.
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { cyc } from '../core/clock.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL } from '../materials/chunks.js';
import { keepAlpha } from '../materials/factory.js';
import { SEARCH } from './downtown.js';
import { NOSHADOW, scene } from './refs.js';

/** @type {THREE.ShaderMaterial} */ let beamMat;
/** @type {THREE.Mesh[]} */ let BEAMS;
const UP=new THREE.Vector3(0,1,0), _d=new THREE.Vector3();

/** Adds one beam per SEARCH entry to the scene. */
export function buildSearchlights(){
  beamMat=new THREE.ShaderMaterial({uniforms:{...G,uStr:{value:0.5},uLen:{value:300},uColor:{value:new THREE.Color('#cfe6ff')}},
    vertexShader:LIGHT_GLSL+`uniform float uLen; varying float vL; varying vec3 vN; varying vec3 vWP; void main(){ vL=position.y/uLen; vec4 wp=modelMatrix*vec4(position,1.); vWP=wp.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=psxSnap(projectionMatrix*viewMatrix*wp);} `,
    fragmentShader:LIGHT_GLSL+`uniform float uStr; uniform vec3 uColor; varying float vL; varying vec3 vN; varying vec3 vWP; void main(){ vec3 V=normalize(cameraPosition-vWP); float e=pow(abs(dot(normalize(vN),V)),1.5);
      float a=e*pow(1.-vL,1.6)*uStr*0.5; float f=fogAmt(length(cameraPosition-vWP),vWP.y); gl_FragColor=vec4(uColor*a*(1.-f*0.7),0.);} `,side:THREE.DoubleSide});
  keepAlpha(beamMat,true);
  const beamGeo=new THREE.CylinderGeometry(7,0.35,300,14,1,true); beamGeo.translate(0,150,0);
  BEAMS=SEARCH.map(([x,y,z,ph])=>{const m=new THREE.Mesh(beamGeo,beamMat);m.position.set(x,y,z);m.renderOrder=4;m.frustumCulled=false;m.userData.ph=ph;scene.add(m);return m});
  NOSHADOW.push(...BEAMS);
}

/** Per frame: beam strength and direction at loop time tw. @param {number} tw */
export function updateSearchlights(tw){
  beamMat.uniforms.uStr.value=P.search; const bk=cyc(0.1), bk2=cyc(0.07);
  BEAMS.forEach(b=>{const ph=b.userData.ph,yw=ph*7+0.9*Math.sin(Math.PI*2*(tw*bk+ph)),e=1.08+0.2*Math.sin(Math.PI*2*(tw*bk2+ph*1.7));
    _d.set(Math.cos(e)*Math.cos(yw),Math.sin(e),Math.cos(e)*Math.sin(yw));b.quaternion.setFromUnitVectors(UP,_d);b.visible=P.search>0.01});
}
