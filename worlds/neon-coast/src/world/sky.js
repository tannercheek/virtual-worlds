// The sky dome. It follows the camera; its colours come from the shared uniforms (skyCol in sky.glsl).
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL, SKY_GLSL } from '../materials/chunks.js';
import { NOSHADOW, scene } from './refs.js';

/** @type {THREE.Mesh} */ let sky;

/** Adds the sky dome to the scene. */
export function buildSky(){
  sky=new THREE.Mesh(new THREE.SphereGeometry(1800,32,16),new THREE.ShaderMaterial({uniforms:{...G},
    vertexShader:`varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);} `,
    fragmentShader:LIGHT_GLSL+SKY_GLSL+`varying vec3 vD; void main(){ gl_FragColor=vec4(skyCol(normalize(vD)),0.);} `,side:THREE.BackSide,depthWrite:false}));
  sky.renderOrder=-1; sky.frustumCulled=false; scene.add(sky); NOSHADOW.push(sky);
}

/** Per frame: centre the dome on the camera. @param {THREE.Vector3} camPos */
export function updateSky(camPos){
  sky.position.copy(camPos);
}
