// Contact shadows and AO proxies (PLAN step 2.3), one half-resolution pass after the scene.
// - Contact shadows: a short screen-space ray march from each pixel toward the key light (sun or moon). It finds
//   the small occluders that the cascades blur or miss: the base of a palm, the gap under a car or a bench.
// - AO proxies: analytic occlusion from the nearest ellipsoids of world/proxies.js (cars, palms, stools, furniture).
// The forward pass does not keep its light terms apart, so the pass estimates them from the depth buffer: the key
// light (with the cascade shadow looked up again, so already-shadowed pixels are left alone), the ambient and the
// nearest lamps. It writes the share of light that stays (1 = untouched). The composite multiplies the scene colour
// by it, before reflections and bloom are added. Everything is a function of the camera and the loop time.

import * as THREE from 'three';
import { P } from '../core/params.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL } from '../materials/chunks.js';
import { PROXIES } from '../world/proxies.js';
import { cam } from './camera.js';
import { rt } from './renderer.js';

/** AO proxies per frame: the nearest NP within 50 m, fading out from 30 m and, like the lights, as they near the cut. */
export const NP=32;
const prxC=Array.from({length:NP},()=>new THREE.Vector4()), prxR=Array.from({length:NP},()=>new THREE.Vector4());
/** @type {THREE.ShaderMaterial} the contact-shadow pass; its texel size follows the render size */
export let csMat;

/**
 * Make the contact-shadow material. Call once, from makePost().
 * @param {Record<string, THREE.IUniform>} PU camera matrices and frame index (post.js)
 * @param {string} postVS full-screen vertex shader
 * @param {string} IGN interleaved gradient noise, `ign(p, frame)`
 */
export function makeContact(PU,postVS,IGN){
  csMat=new THREE.ShaderMaterial({uniforms:{...G,...PU,tDepth:{value:rt.depthTexture},uTexel:{value:new THREE.Vector2()},
      uPrxC:{value:prxC},uPrxR:{value:prxR},uPrxN:{value:0},uCSK:{value:1}},vertexShader:postVS,
    fragmentShader:`\n#define NP ${NP}\n`+LIGHT_GLSL+IGN+`uniform sampler2D tDepth; uniform sampler2DShadow uShadowMap; uniform mat4 uShadowMats[3]; uniform vec4 uCasInfo[3]; uniform float uCasN,uShadowOn;
    uniform mat4 uProj,uProjInv,uCamWorld; uniform vec3 uCamPos; uniform float uFrame; uniform vec2 uTexel;
    uniform vec4 uPrxC[NP]; uniform vec4 uPrxR[NP]; uniform float uPrxN,uCSK; varying vec2 vUv;
    float lin(vec2 uv){ return uProj[3][2]/(texture2D(tDepth,uv).x*2.-1.+uProj[2][2]); }
    vec3 vpos(vec2 uv){ float d=texture2D(tDepth,uv).x; vec4 p=uProjInv*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
    float lum(vec3 c){ return dot(c,vec3(0.2126,0.7152,0.0722)); }
    // the key light's cascade shadow, as the world shader sees it (one hardware-filtered tap instead of nine)
    float shKey(vec3 wp,vec3 n){
      if(uShadowOn<0.001) return 1.;
      for(int i=0;i<3;i++){ if(float(i)>=uCasN) break;
        vec4 sc=uShadowMats[i]*vec4(wp+n*uCasInfo[i].x,1.); vec3 p=sc.xyz/sc.w*0.5+0.5; vec2 e=min(p.xy,1.-p.xy);
        if(min(e.x,e.y)>0.004&&p.z<1.) return 1.-(1.-texture2D(uShadowMap,vec3((p.x+float(i))/3.,p.y,p.z-uCasInfo[i].y)))*uShadowOn; }
      return 1.;
    }
    float fogK(float d,float wy){ float f=uFogDensity*d; float a=1.-exp(-f*f); float hy=max((wy+uCamPos.y)*0.5,0.);
      float h=1.-exp(-uHaze*0.012*d*exp(-hy/max(uHazeH,0.5))); return 1.-(1.-a)*(1.-h); }
    void main(){
      // a half-res pixel centre lies on the edge between full-res depth texels: snap to one, so the neighbours are distinct texels
      vec2 uv=(floor(vUv/uTexel)+0.5)*uTexel;
      if(texture2D(tDepth,uv).x>0.99999){ gl_FragColor=vec4(1.); return; }
      vec3 Pv=vpos(uv); float z=-Pv.z;
      if(z>60.){ gl_FragColor=vec4(1.); return; }
      vec3 l=vpos(uv-vec2(uTexel.x,0.)),r=vpos(uv+vec2(uTexel.x,0.)),d=vpos(uv-vec2(0.,uTexel.y)),u=vpos(uv+vec2(0.,uTexel.y));
      vec3 dx=abs(r.z-Pv.z)<abs(Pv.z-l.z)?r-Pv:Pv-l, dy=abs(u.z-Pv.z)<abs(Pv.z-d.z)?u-Pv:Pv-d;
      vec3 N=normalize(cross(dx,dy)); if(dot(N,Pv)>0.) N=-N;
      float slope=max(abs(dx.z),abs(dy.z))/z;   // depth change per full-res pixel, relative to the depth
      mat3 CR=mat3(uCamWorld); vec3 wp=(uCamWorld*vec4(Pv,1.)).xyz, Nw=CR*N;
      // the light at this pixel, split as the world shader splits it: key (with its cascade shadow), ambient, lamps
      float K=lum(uKeyCol)*ndl(Nw,uKeyDir,0.)*shKey(wp,Nw);
      float A=lum(mix(uGround,uAmbient,Nw.y*0.5+0.5)), Lp=0.;
      for(int i=0;i<NO;i++){ vec3 dl=uLPos[i]-wp; float di=length(dl); float at=clamp(1.-di/uLRange[i],0.,1.); at*=at;
        if(at<=0.) continue; vec3 ld=dl/max(di,1e-3); Lp+=lum(uLCol[i])*at*spot(uLDir[i],ld)*ndl(Nw,ld,0.); }
      // contact shadow: march toward the key light; an occluder is a surface in front of the ray, but not too far in front
      float occ=0., NoL=dot(Nw,uKeyDir);
      if(K>1e-4&&NoL>0.02){
        vec3 Lv=normalize(transpose(CR)*uKeyDir);
        float len=clamp(z*0.025,0.15,1.2), j=ign(gl_FragCoord.xy,uFrame);
        vec3 o=Pv+N*(0.01+z*0.0015);
        for(int i=0;i<12;i++){
          float f=(float(i)+j)/12., t=len*f*(0.35+0.65*f);
          vec3 Q=o+Lv*t; vec4 c=uProj*vec4(Q,1.); if(c.w<=0.) break;
          vec2 q=c.xy/c.w*0.5+0.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break;
          float qz=-Q.z, gap=qz-lin(q), tol=slope*qz*0.75+qz*0.002+0.004;
          if(gap>tol&&gap<tol+0.15+t*0.5){ vec2 e=min(q,1.-q); occ=max(occ,(1.-f*f)*smoothstep(0.,0.04,min(e.x,e.y))); }
        }
        occ*=smoothstep(0.02,0.2,NoL);   // only where the key light really falls (the wrap term on surfaces turned away is left alone)
      }
      // AO proxies: cosine-weighted occlusion of a sphere, in the space where the ellipsoid is a unit sphere.
      // Points deep inside belong to the object itself (a bench leg under its own seat), so the occlusion fades there.
      float pv=1.;
      for(int i=0;i<NP;i++){ if(float(i)>=uPrxN) break;
        vec3 ir=uPrxR[i].xyz, q=(uPrxC[i].xyz-wp)*ir; float l2=dot(q,q); if(l2>16.) continue;
        float l=sqrt(l2), o=clamp(dot(normalize(Nw/ir),q)/(l2*l),0.,1.)*(1.-smoothstep(9.,16.,l2))*smoothstep(0.45,1.,l)*uPrxR[i].w;
        pv*=1.-o; }
      float kept=(K*(1.-occ)+(A+Lp)*pv)/max(A+K+Lp,1e-4);
      kept=mix(kept,1.,max(fogK(z,wp.y),smoothstep(40.,60.,z)));
      gl_FragColor=vec4(vec3(clamp(1.-(1.-kept)*uCSK,0.,1.)),1.);
    }`});
}

/** Contact shadows are on (the pass runs and the composite reads it). */
export const contactOn=()=>P.contact>0.001;

const _f=new THREE.Vector3();
/** @type {{p:import('../world/proxies.js').Proxy,s:number}[]} */
const cand=[];
/** Per frame, after the camera has moved: strength, texel size and the nearest proxies. @param {number} W @param {number} H */
export function updateContact(W,H){
  const cu=csMat.uniforms; cu.uCSK.value=Math.min(1.5,P.contact); cu.uTexel.value.set(1/W,1/H);
  if(!contactOn())return;
  const c=cam.position; _f.set(0,0,-1).applyQuaternion(cam.quaternion); cand.length=0;
  for(const p of PROXIES){const dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,R=Math.max(p.rx,p.ry,p.rz),d=Math.hypot(dx,dy,dz)-R;
    if(d>50||dx*_f.x+dy*_f.y+dz*_f.z<-4*R-2)continue;   // too far, or behind the camera (it reaches about 4 radii)
    cand.push({p,s:d})}
  cand.sort((a,b)=>a.s-b.s);
  const cut=cand.length>NP?cand[NP].s:Infinity, n=Math.min(NP,cand.length);
  for(let i=0;i<n;i++){const {p,s}=cand[i], fade=Math.min(1,(cut-s)/6)*(1-Math.min(1,Math.max(0,(s-30)/20)));
    prxC[i].set(p.x,p.y,p.z,0); prxR[i].set(1/p.rx,1/p.ry,1/p.rz,p.k*fade)}
  cu.uPrxN.value=n;
}
