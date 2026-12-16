// Depth of field (PLAN step 2.2): bokeh blur of the HDR frame, with separate near and far fields, gathered at half resolution.
// Off by default. With it off (or the aperture at 0) nothing here runs, and the composite tone-maps straight into rtLDR.
//
// The passes, when it is on: the composite writes the HDR frame (before tone mapping) into rtHDR; `down` halves it and
// stores the signed circle of confusion (CoC) in alpha; `gather` sums a disc of samples, keeping the far field from
// bleeding over sharper things and letting the near field spread over them; `filter` is a small tent; `combine` mixes
// the blur over the sharp frame by CoC, then does the tone and grade the composite skipped.
//
// Loop-safe: the focus distance is a pure function of the loop clock (a focus pull runs whole cycles per loop), and the
// only other change from frame to frame is the kernel's rotation, from the export sub-frame index or the TAA frame.

import * as THREE from 'three';
import { P } from '../core/params.js';
import { D2R } from '../core/math.js';
import { cam } from './camera.js';
import { PU, pass, TONE_GLSL, GRADE_GLSL } from './post.js';
import { renderer, HF, rt, rtLDR, rtHDR, rtDofA, rtDofB, rtPick } from './renderer.js';

const postVS=`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.);} `;
/** Largest blur, as a fraction of the picture height, at the widest aperture (before the lens factor). */
const MAX_BLUR=0.02, BLUR_CAP=0.04, TAN_REF=Math.tan(27.5*D2R);

// linear depth, and the signed CoC in half-res pixels: negative in front of the focus, positive behind it
const COC_GLSL=`uniform sampler2D tDepth; uniform float uNear,uFar,uFocus,uCocK,uHalfH; uniform vec2 uCE;
    float lz(vec2 uv){ float z=texture2D(tDepth,uv).x*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
    float cocAt(vec2 uv){ float z=lz(uv); return clamp(uCocK*(z-uFocus)/z,-uCocK,uCocK)*uHalfH; }
    float dec(float a){ return (a-uCE.y)/uCE.x; }
`;
/** Shared by down, gather and combine. uCE is how alpha stores the CoC: (1, 0) in half-float targets, scaled into 0–1 otherwise. */
const DU={tDepth:{value:/** @type {THREE.Texture|null} */(null)},uNear:{value:0.3},uFar:{value:4000},uFocus:{value:20},uCocK:{value:0.01},uHalfH:{value:360},uCE:{value:new THREE.Vector2(1,0)}};
/** @type {THREE.ShaderMaterial} */ let downMat;
/** @type {THREE.ShaderMaterial} */ let gatherMat;
/** @type {THREE.ShaderMaterial} */ let filterMat;
/** @type {THREE.ShaderMaterial} */ let combineMat;
/** @type {THREE.ShaderMaterial} */ let pickMat;
const px=new Uint8Array(4);

/**
 * Make the depth-of-field materials. Call once from makePost(), after the composite exists.
 * @param {Record<string, THREE.IUniform>} cu the composite's uniforms (exposure, tone, contrast, brightness, saturation)
 */
export function makeDof(cu){
  DU.tDepth.value=rt.depthTexture; DU.uNear.value=cam.near; DU.uFar.value=cam.far; DU.uCE.value.set(HF?1:1/64,HF?0:0.5);
  downMat=new THREE.ShaderMaterial({uniforms:{...DU,tC:{value:rtHDR.texture},uPx:{value:new THREE.Vector2()}},vertexShader:postVS,
    fragmentShader:COC_GLSL+`uniform sampler2D tC; uniform vec2 uPx; varying vec2 vUv;
    void main(){
      vec2 o=uPx*0.5; vec3 c=vec3(0.); float lo=0.,hi=0.;
      for(int i=0;i<4;i++){ vec2 q=vUv+o*vec2(i==0||i==2?-1.:1.,i<2?-1.:1.); c+=texture2D(tC,q).rgb; float k=cocAt(q); lo=min(lo,k); hi=max(hi,k); }
      c*=0.25; if(any(isnan(c))||any(isinf(c))) c=vec3(0.);
      float k=hi>=-lo?hi:lo;
      gl_FragColor=vec4(min(c,vec3(64.)),k*uCE.x+uCE.y);
    }`});
  // scatter as gather: a sample counts if its own CoC reaches this pixel. Rings of 8i samples cover the disc evenly.
  gatherMat=new THREE.ShaderMaterial({uniforms:{uCE:DU.uCE,tA:{value:rtDofA.texture},uPx:{value:new THREE.Vector2()},uMaxR:{value:1},uRings:{value:1},uRot:{value:0}},vertexShader:postVS,
    fragmentShader:`uniform sampler2D tA; uniform vec2 uPx,uCE; uniform float uMaxR,uRot; uniform int uRings; varying vec2 vUv;
    float dec(float a){ return (a-uCE.y)/uCE.x; }
    float wgt(float coc,float r){ return clamp((coc-r+2.)*0.5,0.,1.); }
    void main(){
      vec4 c0=texture2D(tA,vUv); float coc=dec(c0.a);
      vec3 bg=vec3(0.),fg=vec3(0.); float bw=0.,fw=0.,n=0.;
      for(int i=0;i<=8;i++){ if(i>uRings) break;
        int m=i==0?1:8*i; float r=float(i)/float(uRings)*uMaxR, st=float(i-2*(i/2))*0.5;
        for(int j=0;j<64;j++){ if(j>=m) break;
          float a=uRot+6.2831853*(float(j)+st)/float(m);
          vec4 s=texture2D(tA,vUv+vec2(cos(a),sin(a))*r*uPx); float sc=dec(s.a);
          float b=wgt(max(0.,min(sc,coc)),r); bg+=s.rgb*b; bw+=b;
          float f=wgt(-sc,r); fg+=s.rgb*f; fw+=f; n+=1.;
        }
      }
      bg=bw>0.?bg/bw:c0.rgb; fg=fw>0.?fg/fw:c0.rgb;
      float al=min(1.,fw*3.14159265/n);
      vec3 o=mix(bg,fg,al); if(any(isnan(o))) o=vec3(0.);
      gl_FragColor=vec4(o,al);
    }`});
  filterMat=new THREE.ShaderMaterial({uniforms:{tB:{value:rtDofB.texture},uPx:{value:new THREE.Vector2()}},vertexShader:postVS,
    fragmentShader:`uniform sampler2D tB; uniform vec2 uPx; varying vec2 vUv;
    void main(){ vec2 o=uPx*0.5; gl_FragColor=(texture2D(tB,vUv+vec2(-o.x,-o.y))+texture2D(tB,vUv+vec2(o.x,-o.y))+texture2D(tB,vUv+vec2(-o.x,o.y))+texture2D(tB,vUv+o))*0.25; }`});
  combineMat=new THREE.ShaderMaterial({uniforms:{...DU,tC:{value:rtHDR.texture},tB:{value:rtDofA.texture},
      uExposure:cu.uExposure,uTone:cu.uTone,uCon:cu.uCon,uBri:cu.uBri,uSat:cu.uSat},vertexShader:postVS,
    fragmentShader:COC_GLSL+`uniform sampler2D tC,tB; uniform float uExposure,uTone,uCon,uBri,uSat; varying vec2 vUv;
`+TONE_GLSL+`    void main(){
      vec3 c=texture2D(tC,vUv).rgb; vec4 d=texture2D(tB,vUv);
      float s=smoothstep(0.1,1.,abs(cocAt(vUv)));
      c=mix(c,d.rgb,clamp(s+d.a-s*d.a,0.,1.)); if(any(isnan(c))) c=vec3(0.);
      `+GRADE_GLSL});
  // focus on click: the linear depth under the pointer, log-encoded into two bytes (about 0.015% steps)
  pickMat=new THREE.ShaderMaterial({uniforms:{tDepth:DU.tDepth,uNear:DU.uNear,uFar:DU.uFar,uAt:{value:new THREE.Vector2(0.5,0.5)}},vertexShader:postVS,
    fragmentShader:`uniform sampler2D tDepth; uniform float uNear,uFar; uniform vec2 uAt; varying vec2 vUv;
    void main(){ float d=texture2D(tDepth,uAt).x, z=d>0.99999?uFar:2.*uNear*uFar/(uFar+uNear-(d*2.-1.)*(uFar-uNear));
      float x=floor(clamp(log(z/uNear)/log(uFar/uNear),0.,1.)*65535.+0.5), hi=floor(x/256.);
      gl_FragColor=vec4(hi/255.,(x-hi*256.)/255.,0.,1.); }`});
}

/** Depth of field is on and has something to blur. */
export function dofActive(){return P.dof>0&&P.dofAperture>0}

/** The focus distance at loop time tw: dofFocus, or a pull to dofFocus2 and back, whole cycles per loop. @param {number} tw 0–1 */
export function focusAt(tw){
  const f1=Math.max(0.3,+P.dofFocus); if(!(P.dofPull>0))return f1;
  const f2=Math.max(0.3,+P.dofFocus2), k=Math.max(1,Math.round(P.dofCycles)), e=0.5-0.5*Math.cos(2*Math.PI*tw*k);
  return Math.exp(Math.log(f1)+(Math.log(f2)-Math.log(f1))*e);   // even in log distance, as a focus ring turns
}

/** Per frame: focus and blur size (call after the camera's field of view is known). @param {number} tw loop time, 0–1 */
export function updateDof(tw){
  // a longer lens (narrower view) blurs more at the same aperture, as a real one does
  const k=Math.min(BLUR_CAP,P.dofAperture*MAX_BLUR*TAN_REF/Math.tan(P.fov*D2R/2));
  DU.uFocus.value=focusAt(tw); DU.uCocK.value=k; DU.uHalfH.value=rtDofA.height;
}

/** The blur, from rtHDR into rtLDR. The composite has already drawn rtHDR. */
export function renderDof(){
  const maxR=DU.uCocK.value*rtDofA.height, gu=gatherMat.uniforms;
  downMat.uniforms.uPx.value.set(1/rtHDR.width,1/rtHDR.height); pass(downMat,rtDofA);
  gu.uPx.value.set(1/rtDofA.width,1/rtDofA.height); gu.uMaxR.value=maxR; gu.uRings.value=Math.min(8,Math.max(1,Math.ceil(maxR/2.5)));
  gu.uRot.value=PU.uFrame.value*2.3999632; pass(gatherMat,rtDofB);
  filterMat.uniforms.uPx.value.set(1/rtDofB.width,1/rtDofB.height); pass(filterMat,rtDofA);
  pass(combineMat,rtLDR);
}

/**
 * The distance along the view axis to whatever is drawn at (u, v) in the last frame, in metres.
 * @param {number} u 0–1, left to right @param {number} v 0–1, bottom to top
 */
export function depthAt(u,v){
  pickMat.uniforms.uAt.value.set(u,v); pass(pickMat,rtPick); renderer.readRenderTargetPixels(rtPick,0,0,1,1,px);
  return cam.near*Math.exp((px[0]*256+px[1])/65535*Math.log(cam.far/cam.near));
}
