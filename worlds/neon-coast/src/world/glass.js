// Storefront glass with rain droplets.
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { cyc } from '../core/clock.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL } from '../materials/chunks.js';
import { keepAlpha } from '../materials/factory.js';
import { GLASSES } from './arcade.js';
import { TX, root } from './refs.js';

/** @type {THREE.ShaderMaterial} */ let glassMat;
const tmp=new THREE.Color();

/** Adds a pane for every entry in GLASSES. */
export function buildGlass(){
  glassMat=new THREE.ShaderMaterial({uniforms:{...G,uDrops:{value:TX.drops},uAmt:{value:0},uGlassLight:{value:new THREE.Color()},uK:{value:1}},
    vertexShader:LIGHT_GLSL+`varying vec2 vUv; varying vec3 vWP; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.); vWP=wp.xyz; gl_Position=psxSnap(projectionMatrix*viewMatrix*wp);} `,
    fragmentShader:LIGHT_GLSL+`uniform sampler2D uDrops; uniform float uAmt; uniform float uK; uniform vec3 uGlassLight; varying vec2 vUv; varying vec3 vWP;
    void main(){ vec4 a=texture2D(uDrops,vUv*vec2(6.,1.6)); vec4 b=texture2D(uDrops,vUv*vec2(4.4,1.2)+vec2(0.37,fract(uT*uK)));
      float d=clamp(a.a*0.7+b.a*0.55,0.,1.)*uAmt; float al=0.07+d*0.7; vec3 c=mix(vec3(0.5,0.56,0.6)*0.22,uGlassLight,d);
      float f=fogAmt(length(cameraPosition-vWP),vWP.y); gl_FragColor=vec4(mix(c,hazeCol(normalize(vWP-cameraPosition)),f*0.3),al);} `,side:THREE.DoubleSide});
  keepAlpha(glassMat);
  for(const g of GLASSES){const m=new THREE.Mesh(new THREE.PlaneGeometry(g.z1-g.z0,g.y1-g.y0),glassMat);m.rotation.y=Math.PI/2;m.position.set(g.x,(g.y0+g.y1)/2,(g.z0+g.z1)/2);m.renderOrder=2;root.add(m)}
}

/** Per frame: droplet amount and the light behind the glass. Call after updateLights. */
export function updateGlass(){
  glassMat.uniforms.uAmt.value=Math.min(1,P.rain*P.drops*1.4); glassMat.uniforms.uK.value=cyc(0.15);
  glassMat.uniforms.uGlassLight.value.copy(G.uICol.value[0]).multiplyScalar(0.5).add(tmp.copy(G.uAmbient.value).multiplyScalar(0.5));
}
