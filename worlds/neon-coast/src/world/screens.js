// Arcade cabinet screens and the hotel CRT: animated attract modes, all loop-safe.
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { cyc } from '../core/clock.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL } from '../materials/chunks.js';
import { root } from './refs.js';
import { SCR } from './room.js';

/** @type {THREE.ShaderMaterial} */ let screenMat;

/** Adds every screen quad (SCR, filled by the arcade and the hotel room) as one mesh. */
export function buildScreens(){
  screenMat=new THREE.ShaderMaterial({uniforms:{...G,uScreenK:{value:1},uSK:{value:new THREE.Vector3(1,1,1)}},
    vertexShader:LIGHT_GLSL+`attribute float aMode; varying float vMode; varying vec2 vUv; varying vec3 vWP; void main(){ vMode=aMode; vUv=uv; vec4 wp=modelMatrix*vec4(position,1.); vWP=wp.xyz; gl_Position=psxSnap(projectionMatrix*viewMatrix*wp);} `,
    fragmentShader:LIGHT_GLSL+`uniform float uScreenK; uniform vec3 uSK; varying float vMode; varying vec2 vUv; varying vec3 vWP;
    vec3 attract(float m,vec2 uv){ float a=6.2831853*uT; vec3 c=vec3(0.);
      if(m<0.5){ c=vec3(0.02,0.,0.06); vec2 p=uv-0.5; p.x*=1.25; for(int i=0;i<18;i++){ float fi=float(i); float an=hash12(vec2(fi,1.7))*6.2831; float s=fract(uT*uSK.x+hash12(vec2(fi,9.1))); vec2 sp=vec2(cos(an),sin(an))*s*s*0.75; c+=vec3(0.7,0.85,1.)*(1.-smoothstep(0.,0.045,length(p-sp)))*(0.3+s*1.2);} }
      else if(m<1.5){ if(uv.y>0.45){ c=mix(vec3(1.,0.3,0.6),vec3(0.15,0.,0.35),(uv.y-0.45)/0.55); float sd=length(vec2((uv.x-0.5)*1.3,uv.y-0.5)); if(sd<0.22&&!(uv.y<0.56&&fract(uv.y*40.)<0.45)) c=mix(vec3(1.,0.3,0.5),vec3(1.,0.85,0.3),smoothstep(0.45,0.7,uv.y)); }
        else { float zz=1./(0.47-uv.y+0.03); float gx=(uv.x-0.5)*zz; float ln=max(step(fract(gx*1.5),0.08),step(fract(zz*0.6+uT*uSK.y),0.12)); c=mix(vec3(0.05,0.,0.12),vec3(1.,0.2,0.8),ln); } }
      else if(m<2.5){ c=vec3(0.02,0.04,0.03); float bx=abs(fract(uT*uSK.y)*2.-1.), by=abs(fract(uT*uSK.x+0.3)*2.-1.); vec2 b=vec2(0.1+bx*0.8,0.1+by*0.8);
        c+=vec3(0.4,1.,0.6)*(step(length(uv-b),0.04)+step(abs(uv.x-0.05),0.015)*step(abs(uv.y-b.y),0.12)+step(abs(uv.x-0.95),0.015)*step(abs(uv.y-1.+b.y),0.12)); c+=vec3(0.2,0.5,0.3)*step(abs(uv.x-0.5),0.006)*step(0.5,fract(uv.y*12.)); }
      else if(m<3.5){ vec2 p=uv-0.5; c=(0.5+0.5*cos(6.2831*(length(p)*3.-uT*uSK.z)+vec3(0.,2.,4.)))*0.85; }
      else if(m<4.5){ vec2 g=floor(uv*vec2(8.,12.)); float fall=floor(fract(hash12(vec2(g.x,3.))+uT*uSK.x)*14.)-2.; float on=step(g.y,fall)*step(fall-3.,g.y);
        c=mix(vec3(0.03,0.02,0.08),0.5+0.5*cos(6.2831*hash12(vec2(g.x,7.))+vec3(0.,2.,4.)),on)*step(0.08,fract(uv.x*8.))*step(0.08,fract(uv.y*12.)); }
      else if(m<5.5){ vec2 p=(uv-vec2(0.5,0.58))*2.; float an=a*uSK.y; vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*p; float d=abs(max(abs(q.x),abs(q.y))-0.45);
        c=vec3(0.,0.9,1.)*(1.-smoothstep(0.,0.06,d))+vec3(1.,0.2,0.6)*step(0.5,fract(uT*uSK.z))*step(abs(uv.y-0.14),0.04)*step(abs(uv.x-0.5),0.3); }
      else { float n=hash12(floor(uv*vec2(90.,70.))+floor(uT*600.)); float roll=(1.-smoothstep(0.,0.12,abs(fract(uv.y+uT*uSK.z)-0.5)-0.32)); c=vec3(0.35,0.5,0.85)*(0.3+0.55*n)+roll*0.18; }
      return c; }
    void main(){ vec3 c=attract(vMode,vUv); c*=0.78+0.22*step(0.5,fract(vUv.y*48.)); vec2 d=vUv-0.5; c*=(1.-dot(d,d)*1.6)*uScreenK*1.6;
      float f=fogAmt(length(cameraPosition-vWP),vWP.y)*0.25; gl_FragColor=vec4(mix(c,hazeCol(normalize(vWP-cameraPosition)),f),0.);} `});
  {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(SCR.pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(SCR.uv,2));g.setAttribute('aMode',new THREE.Float32BufferAttribute(SCR.mode,1));root.add(new THREE.Mesh(g,screenMat))}
}

/** Per frame: screen brightness and animation rates. */
export function updateScreens(){
  screenMat.uniforms.uScreenK.value=P.interior; screenMat.uniforms.uSK.value.set(cyc(0.5),cyc(0.25),cyc(0.4));
}
