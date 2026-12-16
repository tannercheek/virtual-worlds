// Post-processing: SSAO, contact shadows (contact.js), SSR, volumetric light, bloom, the composite (tone and grade), TAA, accumulation and the final pass.
// main.js calls makePost() once, after the world is built (SSR shares the ocean's wave uniforms). Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { cyc } from '../core/clock.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL, SKY_GLSL } from '../materials/chunks.js';
import { scene } from '../world/refs.js';
import { WATER_COMMON, WATER_N, waterMat } from '../world/water.js';
import { cam } from './camera.js';
import { gpu } from './perf.js';
import { makeDof, dofActive, updateDof, renderDof } from './dof.js';
import { makeContact, csMat, contactOn, updateContact } from './contact.js';
import { renderer, W, H, rt, rtBright, rtA, rtB, rtC, rtD, rtAO, rtAO2, rtLDR, rtSSR, rtSSR2, rtVol, rtVol2, rtSSRq, rtSSRq2, rtVolq, rtVolq2, rtHDR, rtCS, rtCS2 } from './renderer.js';

const postVS=`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.);} `;
/** Camera matrices and the frame index for the post shaders, set per sub-frame by applyJitter(). */
export const PU={uProj:{value:new THREE.Matrix4()},uProjInv:{value:new THREE.Matrix4()},uCamWorld:{value:new THREE.Matrix4()},uCamPos:{value:new THREE.Vector3()},uFrame:{value:0}};
const IGN=`float ign(vec2 p,float f){ p+=f*vec2(5.588238,3.377); return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }`;
// The composite shader, in four parts. With depth of field on, compHdrMat runs the first and third (the HDR frame,
// before tone mapping) and dof.js does the tone and grade after the blur. With it off, compMat is the four together.
const COMP_HEAD=`uniform sampler2D tD; uniform sampler2D tBloom; uniform sampler2D tBloom2; uniform sampler2D tBright; uniform sampler2D tDepth; uniform sampler2D tAO; uniform sampler2D tSSR; uniform sampler2D tVol; uniform sampler2D tCS; uniform vec2 uRes; uniform float uT;
    uniform float uSat,uCon,uBri,uBloom,uRefl,uReflLen,uHeat,uChroma,uWobble,uNear,uFar,uAO,uExposure,uTone,uSSROn,uVolOn,uCSOn; uniform vec2 uHK; uniform vec3 uVK;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    vec3 comp(vec2 uv){
      vec4 s=textureLod(tD,uv,0.); vec3 c=s.rgb; if(any(isnan(c))) c=vec3(0.);
      bool water=s.a>1.0005; float refl=water?s.a-1.:max(s.a,0.);
      if(uAO>0.){ float ao=texture2D(tAO,uv).r; float m=max(c.r,max(c.g,c.b)); c*=mix(1.,ao,uAO*(1.-smoothstep(0.6,1.4,m))); }
      if(uCSOn>0.5&&!water){ float k=texture2D(tCS,uv).r; float m=max(c.r,max(c.g,c.b)); c*=mix(1.,k,1.-smoothstep(1.2,3.,m)); }
      if(uSSROn>0.5&&abs(s.a)>0.004) c+=texture2D(tSSR,uv).rgb*uRefl;
      if(uVolOn>0.5) c+=texture2D(tVol,uv).rgb;
      c+=(texture2D(tBloom,uv).rgb+texture2D(tBloom2,uv).rgb*0.9)*uBloom;
      if(refl>0.003&&uRefl>0.){ vec3 acc=vec3(0.);
        for(int i=1;i<=16;i++){ float fi=float(i)/16.; vec2 q=uv+vec2(0.,fi*uReflLen); float w=(1.-fi)*(1.-fi)*step(q.y,0.995);
          vec3 sc=textureLod(tD,q,0.).rgb; float m=max(sc.r,max(sc.g,sc.b)); sc*=max(m-0.4,0.)/max(m,1e-3);
          acc+=(sc+texture2D(tBright,q).rgb)*w; }
        c+=acc*(refl*uRefl*0.42*(water||uSSROn<0.5?1.:0.45)); }
      return c; }
`;
/** Tone mapping: aces() and tone(), which read uExposure and uTone. */
export const TONE_GLSL=`    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.); }
    vec3 tone(vec3 c){ c*=uExposure; if(uTone<0.5) return c;
      if(uTone>1.5){ vec3 t=aces(c*0.72); float l=dot(t,vec3(0.2126,0.7152,0.0722)); return mix(vec3(l),t,1.1); }
      float m=max(c.r,max(c.g,c.b));
      if(m>0.62){ float k=0.62+0.38*(1.-exp(-(m-0.62)/0.38)); c*=k/m; c=mix(c,vec3(k),smoothstep(1.,3.5,m)*0.55); } return c; }
`;
const COMP_WARP=`    void main(){
      vec2 uv=vUv; float a=6.2831853*uT;
      if(uHeat>0.){ float z=texture2D(tDepth,uv).x; float zn=z*2.-1.; float lin=2.*uNear*uFar/(uFar+uNear-zn*(uFar-uNear));
        float m=smoothstep(12.,120.,lin)*(z<0.99999?1.:0.5)*(1.-smoothstep(0.35,0.8,uv.y));
        uv.x+=(sin(uv.y*uRes.y*0.35+a*uHK.x)*0.6+sin(uv.y*uRes.y*0.9-a*uHK.y+1.3)*0.4)*uHeat*m*1.6/uRes.x;
        uv.y+=sin(uv.x*uRes.x*0.05+a*uHK.x)*uHeat*m*0.6/uRes.y; }
      if(uWobble>0.){ uv.x+=(sin(uv.y*7.+a*uVK.x)*0.0025+sin(uv.y*31.-a*uVK.y)*0.0008)*uWobble;
        float band=fract(-uT*uVK.z); float bd=abs(uv.y-band); bd=min(bd,1.-bd);
        uv.x+=(h(vec2(floor(uv.y*uRes.y),floor(uT*240.)))-0.5)*0.02*(1.-smoothstep(0.,0.06,bd))*uWobble; }
      vec3 c;
      if(uChroma>0.){ float o=uChroma*2.5/uRes.x*(uRes.y/360.); c=vec3(comp(uv+vec2(o,0.)).r,comp(uv).g,comp(uv-vec2(o,0.)).b); } else c=comp(uv);
      `;
/** The end of the composite's main(): tone, contrast, brightness and saturation of `c` into gl_FragColor. */
export const GRADE_GLSL=`c=tone(c);
      c=(c-0.5)*uCon+0.5+uBri;
      float l=dot(c,vec3(0.299,0.587,0.114)); c=mix(vec3(l),c,uSat);
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`;
/** @type {THREE.ShaderMaterial} */ let aoMat;
/** @type {THREE.ShaderMaterial} */ let aoBlurMat;
/** @type {THREE.ShaderMaterial} SSR; its texel size follows the render size */ export let ssrMat;
/** @type {THREE.ShaderMaterial} volumetric light */ export let volMat;
/** @type {THREE.ShaderMaterial} volumetric light with 12 steps instead of 18 (PS4 lite, live only); shares volMat's uniforms */ let volLiteMat;
/** @type {THREE.ShaderMaterial} bloom bright pass; its texel size follows the render size */ export let brightMat;
/** @type {THREE.ShaderMaterial} */ let blurMat;
/** @type {THREE.ShaderMaterial} composite: AO, contact shadows, SSR, volumetrics, bloom, streaks, tone and grade */ export let compMat;
/** @type {THREE.ShaderMaterial} the composite without tone and grade, into the HDR target (depth of field on); shares compMat's uniforms */ let compHdrMat;
/** @type {THREE.ShaderMaterial} TAA resolve */ export let taaMat;
/** @type {THREE.ShaderMaterial} export sub-frame accumulation (additive) */ export let accMat;
/** @type {THREE.ShaderMaterial} FXAA or sharpen, vignette, VHS, grain, bit depth and dither */ export let finalMat;
/** @type {THREE.Scene} */ let postScene;
/** @type {THREE.OrthographicCamera} */ let postCam;
/** @type {THREE.Mesh<THREE.PlaneGeometry, THREE.Material>} */ let postMesh;

/** Make the post materials and the full-screen quad. Call once, after initRenderer() and buildWater(). */
export function makePost(){
  aoMat=new THREE.ShaderMaterial({uniforms:{tDepth:{value:rt.depthTexture},uNear:{value:0.3},uFar:{value:4000},uTan:{value:new THREE.Vector2(1,1)},uTexel:{value:new THREE.Vector2()},uRad:{value:0.55},uFrame:PU.uFrame},vertexShader:postVS,
    fragmentShader:IGN+`uniform sampler2D tDepth; uniform float uNear,uFar,uRad,uFrame; uniform vec2 uTan,uTexel; varying vec2 vUv;
    float lz(vec2 uv){ float z=texture2D(tDepth,uv).x*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
    vec3 vp(vec2 uv){ float z=lz(uv); return vec3((uv*2.-1.)*uTan*z,-z); }
    void main(){
      if(texture2D(tDepth,vUv).x>0.99995){ gl_FragColor=vec4(1.); return; }
      vec3 p=vp(vUv); if(-p.z>220.){ gl_FragColor=vec4(1.); return; }
      vec3 l=vp(vUv-vec2(uTexel.x,0.)),r=vp(vUv+vec2(uTexel.x,0.)),d=vp(vUv-vec2(0.,uTexel.y)),u=vp(vUv+vec2(0.,uTexel.y));
      vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l, dy=abs(u.z-p.z)<abs(p.z-d.z)?u-p:p-d;
      vec3 n=normalize(cross(dx,dy)); if(dot(n,p)>0.) n=-n;
      vec3 t=normalize(abs(n.y)<0.99?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))); vec3 b=cross(n,t);
      float R=uRad*clamp(-p.z*0.05,0.4,2.5), a0=ign(gl_FragCoord.xy,uFrame)*6.2831, occ=0.;
      for(int i=0;i<16;i++){
        float fi=float(i)+0.5, a=a0+fi*2.39996, rr=sqrt(fi/16.);
        vec3 dir=vec3(cos(a)*rr,sin(a)*rr,sqrt(max(0.,1.-rr*rr)));
        vec3 s=p+(t*dir.x+b*dir.y+n*dir.z)*R*(0.2+0.8*fi/16.);
        vec2 suv=(s.xy/(-s.z))/uTan*0.5+0.5; float sz=-lz(suv);
        occ+=step(s.z+0.03,sz)*smoothstep(0.,1.,R/max(abs(p.z-sz),1e-3));
      }
      gl_FragColor=vec4(vec3(1.-occ/16.),1.);
    }`});
  // depth-aware blur so occlusion does not bleed across silhouettes
  aoBlurMat=new THREE.ShaderMaterial({uniforms:{tD:{value:null},tDepth:{value:rt.depthTexture},uDir:{value:new THREE.Vector2()},uNear:{value:0.3},uFar:{value:4000}},vertexShader:postVS,
    fragmentShader:`uniform sampler2D tD,tDepth; uniform vec2 uDir; uniform float uNear,uFar; varying vec2 vUv;
    float lz(vec2 uv){ float z=texture2D(tDepth,uv).x*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
    void main(){ float z0=lz(vUv),s=0.,w=0.;
      for(int i=-4;i<=4;i++){ vec2 q=vUv+uDir*float(i); float wi=exp(-float(i*i)/9.)*exp(-abs(lz(q)-z0)/(z0*0.03+0.04)); s+=texture2D(tD,q).r*wi; w+=wi; }
      gl_FragColor=vec4(vec3(s/max(w,1e-4)),1.); }`});
  // screen-space reflections: view-space ray march on the depth buffer; rough surfaces read blurrier mips; water and rain ripples bend the ray
  ssrMat=new THREE.ShaderMaterial({uniforms:{...G,...PU,uWaves:waterMat.uniforms.uWaves,uWaveK:waterMat.uniforms.uWaveK,uRipK:waterMat.uniforms.uRipK,
      tD:{value:rt.texture},tDepth:{value:rt.depthTexture},uTexel:{value:new THREE.Vector2()},uSSRK:{value:1}},vertexShader:postVS,
    fragmentShader:LIGHT_GLSL+SKY_GLSL+WATER_COMMON+WATER_N+IGN+`uniform sampler2D tD,tDepth; uniform mat4 uProj,uProjInv,uCamWorld; uniform vec3 uCamPos; uniform vec2 uTexel; uniform float uFrame,uSSRK,uRainAmt,uPudK; varying vec2 vUv;
    vec3 vpos(vec2 uv){ float d=texture2D(tDepth,uv).x; vec4 p=uProjInv*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
    vec2 ripple(vec2 p){ vec2 g=vec2(0.); vec2 ci=floor(p);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=ci+vec2(float(i),float(j)); float h=hash12(c); vec2 d=p-(c+vec2(hash12(c+3.1),hash12(c+7.7))); float r=length(d);
        float ph=fract(uT*uPudK+h), rr=ph*0.85, w=(1.-ph)*(1.-smoothstep(0.,0.1,abs(r-rr))); g+=d/max(r,1e-3)*w*sin((r-rr)*50.); } return g; }
    void main(){
      float a=textureLod(tD,vUv,0.).a; bool water=a>1.0005; bool inside=a<0.; float r=water?a-1.:abs(a);
      float dz=texture2D(tDepth,vUv).x;
      if(r<0.01||dz>0.99999){ gl_FragColor=vec4(0.); return; }
      vec3 P=vpos(vUv);
      vec3 l=vpos(vUv-vec2(uTexel.x,0.)),rr=vpos(vUv+vec2(uTexel.x,0.)),d=vpos(vUv-vec2(0.,uTexel.y)),u=vpos(vUv+vec2(0.,uTexel.y));
      vec3 dx=abs(rr.z-P.z)<abs(P.z-l.z)?rr-P:P-l, dy=abs(u.z-P.z)<abs(P.z-d.z)?u-P:P-d;
      vec3 N=normalize(cross(dx,dy)); if(dot(N,P)>0.) N=-N;
      mat3 CR=mat3(uCamWorld); vec3 wp=(uCamWorld*vec4(P,1.)).xyz; vec3 Nw=CR*N, Vw=normalize(uCamPos-wp);
      float rough=water?0.03:mix(0.3,0.03,smoothstep(0.35,0.95,r));
      if(water) Nw=waterN(wp.xz,1.-smoothstep(120.,900.,length(wp-uCamPos))*0.65);
      else if(uRainAmt>0.){ vec2 rp=ripple(wp.xz*1.7); Nw=normalize(Nw+vec3(rp.x,0.,rp.y)*0.45*uRainAmt); }
      float h1=ign(gl_FragCoord.xy,uFrame), h2=ign(gl_FragCoord.yx+17.,uFrame);
      vec3 jit=vec3(h1-0.5,h2-0.5,fract(h1+h2)-0.5)*rough*0.14;
      N=normalize(transpose(CR)*normalize(Nw+jit));
      vec3 R=reflect(normalize(P),N);
      vec3 hit=vec3(0.); float conf=0.;
      if(R.z<0.3){
        float t=0.,st=0.1+0.12*h1,pt=0.;
        for(int i=0;i<36;i++){
          pt=t; t+=st; st*=1.13; vec3 Q=P+R*t;
          vec4 c=uProj*vec4(Q,1.); if(c.w<=0.) break; vec2 q=c.xy/c.w*0.5+0.5;
          if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break;
          float dd=vpos(q).z-Q.z;
          if(dd>0.&&dd<max(0.35,st*2.2)){
            float lo=pt,hi=t;
            for(int k=0;k<5;k++){ float m=(lo+hi)*0.5; vec3 M=P+R*m; vec4 cm=uProj*vec4(M,1.); vec2 qm=cm.xy/cm.w*0.5+0.5; if(vpos(qm).z-M.z>0.) hi=m; else lo=m; }
            vec3 Hh=P+R*hi; vec4 ch=uProj*vec4(Hh,1.); vec2 qh=ch.xy/ch.w*0.5+0.5;
            vec2 ed=min(qh,1.-qh);
            conf=smoothstep(0.,0.07,min(ed.x,ed.y))*(1.-smoothstep(28.,48.,hi))*(1.-smoothstep(0.,0.3,R.z));
            hit=textureLod(tD,qh,rough*6.+hi*rough*0.25).rgb;
            break;
          }
        }
      }
      vec3 Rw=normalize(CR*R), Rh=normalize(vec3(Rw.x,abs(Rw.y),Rw.z));
      vec3 o;
      if(water){
        float fr=0.03+0.97*pow(omc(dot(Nw,Vw)),5.); float fw=clamp(fr*1.15+0.1,0.,1.);
        o=fw*conf*(min(hit,vec3(8.))-skyCol(Rh))*r;
      } else {
        float fr=(inside?0.12:0.05)+0.9*pow(omc(dot(Nw,Vw)),5.);
        vec3 fb=inside?vec3(0.):hazeCol(Rh)*0.55;
        o=r*fr*(conf*min(hit,vec3(8.))+(1.-conf)*fb);
      }
      if(any(isnan(o))) o=vec3(0.);
      gl_FragColor=vec4(o*uSSRK,conf);
    }`});
  // volumetric light: in-scattering along each view ray from the key light (through the shadow cascades) and from nearby lamps
  const volU={...G,...PU,tDepth:{value:rt.depthTexture},uVolDens:{value:0.01},uVolG:{value:0.55},uSunK:{value:1},uLocalK:{value:0.2},uVolMax:{value:140}};
  const volFS=LIGHT_GLSL+IGN+`uniform sampler2D tDepth; uniform sampler2DShadow uShadowMap; uniform mat4 uShadowMats[3]; uniform vec4 uCasInfo[3]; uniform float uCasN,uShadowOn;
    uniform mat4 uProjInv,uCamWorld; uniform vec3 uCamPos; uniform float uFrame,uVolDens,uVolG,uSunK,uLocalK,uVolMax; varying vec2 vUv;
    float shVol(vec3 wp){
      if(uShadowOn<0.001) return 1.;
      for(int i=0;i<3;i++){ if(float(i)>=uCasN) break;
        vec4 sc=uShadowMats[i]*vec4(wp,1.); vec3 p=sc.xyz/sc.w*0.5+0.5; vec2 e=min(p.xy,1.-p.xy);
        if(min(e.x,e.y)>0.003&&p.z<1.) return mix(1.,texture2D(uShadowMap,vec3((p.x+float(i))/3.,p.y,p.z-uCasInfo[i].y*2.)),uShadowOn); }
      return 1.;
    }
    float hg(float c,float g){ float g2=g*g; return (1.-g2)/(12.566*pow(max(1.+g2-2.*g*c,1e-4),1.5)); }
    void main(){
      float d=texture2D(tDepth,vUv).x;
      vec4 vp=uProjInv*vec4(vUv*2.-1.,d*2.-1.,1.); vp/=vp.w;
      vec3 wp=(uCamWorld*vec4(vp.xyz,1.)).xyz, ro=uCamPos, rd=wp-ro; float len=length(rd); rd/=max(len,1e-4);
      if(d>0.99999) len=uVolMax; len=min(len,uVolMax);
      int cand[8]; int nc=0;
      for(int i=0;i<NO;i++){ if(nc>=8) break; vec3 lp=uLPos[i]-ro; float tt=clamp(dot(lp,rd),0.,len);
        if(length(lp-rd*tt)<uLRange[i]*0.85&&dot(uLCol[i],vec3(1.))>0.02){ cand[nc]=i; nc++; } }
      int ci[4]; int ni=0;
      for(int i=0;i<NI;i++){ if(ni>=4) break; vec3 lp=uIPos[i]-ro; float tt=clamp(dot(lp,rd),0.,len);
        if(length(lp-rd*tt)<uIRange[i]*0.8&&dot(uICol[i],vec3(1.))>0.02){ ci[ni]=i; ni++; } }
      float j=ign(gl_FragCoord.xy,uFrame); const int NS=18; float dt=len/float(NS);
      vec3 keyS=uKeyCol*hg(dot(rd,uKeyDir),uVolG)*uSunK, acc=vec3(0.);
      for(int s=0;s<NS;s++){
        float t=(float(s)+j)*dt; vec3 x=ro+rd*t;
        float dens=uVolDens*(0.25+0.75*exp(-max(x.y,0.)/max(uHazeH,0.5)));
        vec3 Ls=keyS*shVol(x);
        for(int k=0;k<8;k++){ if(k>=nc) break; int i=cand[k]; vec3 dl=uLPos[i]-x; float di=length(dl); float at=clamp(1.-di/uLRange[i],0.,1.); at*=at*spot(uLDir[i],dl/max(di,1e-3)); Ls+=uLCol[i]*(at*uLocalK); }
        for(int k=0;k<4;k++){ if(k>=ni) break; int i=ci[k]; float di=length(uIPos[i]-x); float at=clamp(1.-di/uIRange[i],0.,1.); Ls+=uICol[i]*(at*at*uLocalK*0.7); }
        acc+=Ls*(dens*dt);
      }
      if(any(isnan(acc))) acc=vec3(0.);
      gl_FragColor=vec4(acc,1.);
    }`;
  volMat=new THREE.ShaderMaterial({uniforms:volU,vertexShader:postVS,fragmentShader:volFS});
  volLiteMat=new THREE.ShaderMaterial({uniforms:volU,vertexShader:postVS,fragmentShader:volFS.replace('const int NS=18;','const int NS=12;')});
  brightMat=new THREE.ShaderMaterial({uniforms:{tD:{value:rt.texture},uTexel:{value:new THREE.Vector2(1/W,1/H)},uThr:{value:0.6}},vertexShader:postVS,
    fragmentShader:`uniform sampler2D tD; uniform vec2 uTexel; uniform float uThr; varying vec2 vUv;
    void main(){ vec3 c=(textureLod(tD,vUv+uTexel*vec2(-1.,-1.),0.).rgb+textureLod(tD,vUv+uTexel*vec2(1.,-1.),0.).rgb+textureLod(tD,vUv+uTexel*vec2(-1.,1.),0.).rgb+textureLod(tD,vUv+uTexel*vec2(1.,1.),0.).rgb)*0.25;
      if(any(isnan(c))||any(isinf(c))) c=vec3(0.); c=min(c,vec3(64.));
      float m=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*max(m-uThr,0.)/max(m,1e-4),1.);} `});
  blurMat=new THREE.ShaderMaterial({uniforms:{tD:{value:null},uDir:{value:new THREE.Vector2()}},vertexShader:postVS,
    fragmentShader:`uniform sampler2D tD; uniform vec2 uDir; varying vec2 vUv;
    void main(){ vec4 c=texture2D(tD,vUv)*0.2270270; c+=(texture2D(tD,vUv+uDir*1.3846154)+texture2D(tD,vUv-uDir*1.3846154))*0.3162162;
      c+=(texture2D(tD,vUv+uDir*3.2307692)+texture2D(tD,vUv-uDir*3.2307692))*0.0702703; gl_FragColor=c;} `});
  compMat=new THREE.ShaderMaterial({
    uniforms:{tD:{value:rt.texture},tBloom:{value:rtB.texture},tBloom2:{value:rtD.texture},tBright:{value:rtBright.texture},tDepth:{value:rt.depthTexture},tAO:{value:rtAO.texture},tSSR:{value:rtSSR.texture},tVol:{value:rtVol.texture},tCS:{value:rtCS.texture},uRes:G.uRes,uT:G.uT,
      uSat:{value:1},uCon:{value:1},uBri:{value:0},uBloom:{value:0.8},uRefl:{value:0.8},uReflLen:{value:0.45},uHeat:{value:0},uChroma:{value:0},uWobble:{value:0},
      uNear:{value:0.3},uFar:{value:4000},uAO:{value:0.6},uExposure:{value:1},uTone:{value:1},uHK:{value:new THREE.Vector2(3,5)},uVK:{value:new THREE.Vector3(2,7,1)},uSSROn:{value:0},uVolOn:{value:0},uCSOn:{value:0}},
    vertexShader:postVS,
    fragmentShader:COMP_HEAD+TONE_GLSL+COMP_WARP+GRADE_GLSL});
  compHdrMat=new THREE.ShaderMaterial({uniforms:compMat.uniforms,vertexShader:postVS,
    fragmentShader:COMP_HEAD+COMP_WARP+`if(any(isnan(c))||any(isinf(c))) c=vec3(0.);
      gl_FragColor=vec4(min(c,vec3(64.)),1.);
    }`});
  // temporal AA: reproject last frame through the depth buffer, clamp it to this frame's neighbourhood, blend
  taaMat=new THREE.ShaderMaterial({uniforms:{...PU,tCur:{value:rtLDR.texture},tHist:{value:null},tDepth:{value:rt.depthTexture},uPrevVP:{value:new THREE.Matrix4()},uPx:{value:new THREE.Vector2()},uAlpha:{value:0.1}},vertexShader:postVS,
    fragmentShader:`uniform sampler2D tCur,tHist,tDepth; uniform mat4 uProjInv,uCamWorld,uPrevVP; uniform vec2 uPx; uniform float uAlpha; varying vec2 vUv;
    vec3 yc(vec3 c){ return vec3(0.25*c.r+0.5*c.g+0.25*c.b,0.5*c.r-0.5*c.b,-0.25*c.r+0.5*c.g-0.25*c.b); }
    vec3 rgb(vec3 y){ return vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z); }
    vec3 histCR(vec2 uv){ vec2 pos=uv/uPx, t1=floor(pos-0.5)+0.5, f=pos-t1;
      vec2 w0=f*(-0.5+f*(1.-0.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(0.5+f*(2.-1.5*f)), w3=f*f*(-0.5+0.5*f), w12=w1+w2;
      vec2 t0=(t1-1.)*uPx, t3=(t1+2.)*uPx, t12=(t1+w2/w12)*uPx;
      vec3 r=texture2D(tHist,vec2(t12.x,t0.y)).rgb*(w12.x*w0.y)+texture2D(tHist,vec2(t0.x,t12.y)).rgb*(w0.x*w12.y)+texture2D(tHist,t12).rgb*(w12.x*w12.y)
        +texture2D(tHist,vec2(t3.x,t12.y)).rgb*(w3.x*w12.y)+texture2D(tHist,vec2(t12.x,t3.y)).rgb*(w12.x*w3.y);
      return max(r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),0.); }
    void main(){
      vec3 c=texture2D(tCur,vUv).rgb; float d=1.; vec3 m1=vec3(0.),m2=vec3(0.);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y))*uPx; d=min(d,texture2D(tDepth,vUv+o).x); vec3 s=yc(texture2D(tCur,vUv+o).rgb); m1+=s; m2+=s*s; }
      m1/=9.; m2/=9.; vec3 sg=sqrt(max(m2-m1*m1,0.));
      vec4 v=uProjInv*vec4(vUv*2.-1.,d*2.-1.,1.); v/=v.w; vec4 pc=uPrevVP*(uCamWorld*vec4(v.xyz,1.)); vec2 puv=pc.xy/pc.w*0.5+0.5;
      float a=uAlpha; if(pc.w<=0.||puv.x<0.||puv.x>1.||puv.y<0.||puv.y>1.) a=1.;
      vec3 hy=clamp(yc(histCR(puv)),m1-sg*1.2,m1+sg*1.2);
      gl_FragColor=vec4(mix(rgb(hy),c,a),1.);
    }`});
  accMat=new THREE.ShaderMaterial({uniforms:{tD:{value:rtLDR.texture},uW:{value:1}},vertexShader:postVS,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthTest:false,depthWrite:false,
    fragmentShader:`uniform sampler2D tD; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(tD,vUv).rgb*uW,uW); }`});
  finalMat=new THREE.ShaderMaterial({
    uniforms:{tL:{value:rtLDR.texture},uPx:{value:new THREE.Vector2(1/W,1/H)},uFxaa:{value:1},uSharp:{value:0},uVig:{value:0.3},uScan:{value:0},uNoise:{value:0},uGrain:{value:0.02},uBits:{value:8},uDither:{value:0},uSeed:{value:0},uRes:G.uRes},
    vertexShader:postVS,
    fragmentShader:`uniform sampler2D tL; uniform vec2 uPx; uniform vec2 uRes; uniform float uFxaa,uSharp,uVig,uScan,uNoise,uGrain,uBits,uDither,uSeed; varying vec2 vUv;
    const float BY[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    vec3 fxaa(vec2 uv){
      vec3 nw=texture2D(tL,uv+vec2(-1.,-1.)*uPx).rgb, ne=texture2D(tL,uv+vec2(1.,-1.)*uPx).rgb, sw=texture2D(tL,uv+vec2(-1.,1.)*uPx).rgb, se=texture2D(tL,uv+vec2(1.,1.)*uPx).rgb, m=texture2D(tL,uv).rgb;
      vec3 lw=vec3(0.299,0.587,0.114); float lNW=dot(nw,lw),lNE=dot(ne,lw),lSW=dot(sw,lw),lSE=dot(se,lw),lM=dot(m,lw);
      float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))), lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
      vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE)));
      float red=max((lNW+lNE+lSW+lSE)*0.03125,1./128.), rcp=1./(min(abs(dir.x),abs(dir.y))+red);
      dir=clamp(dir*rcp,vec2(-8.),vec2(8.))*uPx;
      vec3 A=0.5*(texture2D(tL,uv+dir*(1./3.-0.5)).rgb+texture2D(tL,uv+dir*(2./3.-0.5)).rgb);
      vec3 B=A*0.5+0.25*(texture2D(tL,uv-dir*0.5).rgb+texture2D(tL,uv+dir*0.5).rgb);
      float lB=dot(B,lw); return (lB<lMin||lB>lMax)?A:B; }
    void main(){
      vec3 c=uFxaa>0.5?fxaa(vUv):texture2D(tL,vUv).rgb;
      if(uSharp>0.){ vec3 b=(texture2D(tL,vUv+vec2(uPx.x,0.)).rgb+texture2D(tL,vUv-vec2(uPx.x,0.)).rgb+texture2D(tL,vUv+vec2(0.,uPx.y)).rgb+texture2D(tL,vUv-vec2(0.,uPx.y)).rgb)*0.25; c=max(c+(c-b)*uSharp*1.6,0.); }
      vec2 d=vUv-0.5; c*=1.-uVig*dot(d,d)*1.8;
      float px=max(1.,floor(uRes.y/360.+0.5));
      if(uScan>0.) c*=1.-uScan*0.3*step(px,mod(gl_FragCoord.y,2.*px));
      if(uNoise>0.){ float n=h(floor(gl_FragCoord.xy/px*vec2(0.5,1.))+uSeed*17.13); c+=(n-0.5)*0.12*uNoise; if(n>1.-0.004*uNoise) c+=vec3(0.6); c=mix(c,vec3(dot(c,vec3(0.333))),0.15*uNoise); }
      c+=(h(floor(gl_FragCoord.xy)+uSeed*13.17)-0.5)*uGrain;
      float lv=pow(2.,uBits)-1.; ivec2 q=ivec2(mod(gl_FragCoord.xy,4.)); float b=(BY[q.y*4+q.x]/16.-0.47)*uDither;
      c=floor(clamp(c,0.,1.)*lv+0.5+b)/lv;
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`});
  postScene=new THREE.Scene(); postCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1); postMesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),compMat);
  postScene.add(postMesh);
  makeDof(compMat.uniforms);
  makeContact(PU,postVS,IGN);
}
/** Draw one full-screen pass. @param {THREE.ShaderMaterial} mat @param {THREE.WebGLRenderTarget | null} target null = the canvas */
export function pass(mat,target){postMesh.material=mat;renderer.setRenderTarget(target);renderer.render(postScene,postCam)}
/** Separable Gaussian blur step. @param {THREE.WebGLRenderTarget} src @param {THREE.WebGLRenderTarget} dst @param {number} dx @param {number} dy texels */
export function blur(src,dst,dx,dy){blurMat.uniforms.tD.value=src.texture;blurMat.uniforms.uDir.value.set(dx/src.width,dy/src.height);pass(blurMat,dst)}

/**
 * Render the scene into rt, then AO, contact shadows, SSR, volumetrics and bloom, and composite into rtLDR (through depth of field, if it is on).
 * @param {boolean} [lite] PS4 lite live frame: SSR and volumetrics at quarter resolution, volumetrics with 12 steps
 */
export function renderScene(lite=false){
  gpu('scene',()=>{renderer.setRenderTarget(rt); renderer.render(scene,cam)});
  if(P.ao>0.001)gpu('ssao',()=>{pass(aoMat,rtAO);
    aoBlurMat.uniforms.tD.value=rtAO.texture;aoBlurMat.uniforms.uDir.value.set(1/rtAO.width,0);pass(aoBlurMat,rtAO2);
    aoBlurMat.uniforms.tD.value=rtAO2.texture;aoBlurMat.uniforms.uDir.value.set(0,1/rtAO.height);pass(aoBlurMat,rtAO)});
  if(contactOn())gpu('contact',()=>{pass(csMat,rtCS);
    aoBlurMat.uniforms.tD.value=rtCS.texture;aoBlurMat.uniforms.uDir.value.set(1/rtCS.width,0);pass(aoBlurMat,rtCS2);
    aoBlurMat.uniforms.tD.value=rtCS2.texture;aoBlurMat.uniforms.uDir.value.set(0,1/rtCS.height);pass(aoBlurMat,rtCS)});
  // at quarter resolution the blur radius is halved, so it stays the same width on screen
  const cu=compMat.uniforms, k=lite?0.5:1;
  if(G.uSSROn.value>0.5)gpu('ssr',()=>{const a=lite?rtSSRq:rtSSR, b=lite?rtSSRq2:rtSSR2;
    pass(ssrMat,a);blur(a,b,0.75*k,0);blur(b,a,0,0.75*k);cu.tSSR.value=a.texture});
  if(cu.uVolOn.value>0.5)gpu('volumetrics',()=>{const a=lite?rtVolq:rtVol, b=lite?rtVolq2:rtVol2;
    pass(lite?volLiteMat:volMat,a);blur(a,b,k,0);blur(b,a,0,k);cu.tVol.value=a.texture});
  gpu('bloom',()=>{pass(brightMat,rtBright); const rr=P.bloomRadius;
  blur(rtBright,rtA,rr,0); blur(rtA,rtB,0,rr); blur(rtB,rtA,rr*2,0); blur(rtA,rtB,0,rr*2);
  blur(rtB,rtC,rr*1.5,0); blur(rtC,rtD,0,rr*1.5); blur(rtD,rtC,rr*3,0); blur(rtC,rtD,0,rr*3)});
  if(dofActive()){gpu('composite',()=>pass(compHdrMat,rtHDR)); gpu('dof',renderDof)}   // depth of field: blur the HDR frame, then tone and grade
  else gpu('composite',()=>pass(compMat,rtLDR));
}

/** Per frame: post settings from P (call after the shared uniforms are set). @param {number} tw loop time, 0–1 */
export function updatePost(tw){
  brightMat.uniforms.uThr.value=P.bloomThr;
  const au=aoMat.uniforms; au.uTan.value.set(G.uTanHalf.value*16/9,G.uTanHalf.value); au.uTexel.value.set(1/W,1/H);
  const cu=compMat.uniforms; cu.uSat.value=P.sat; cu.uCon.value=P.contrast; cu.uBri.value=P.bright; cu.uBloom.value=P.bloom; cu.uRefl.value=P.reflect; cu.uReflLen.value=P.reflectLen;
  cu.uHeat.value=P.heat; cu.uChroma.value=P.vhsChroma; cu.uWobble.value=P.vhsWobble; cu.uAO.value=P.ao; cu.uExposure.value=P.exposure; cu.uTone.value=P.tonemap;
  cu.uHK.value.set(cyc(0.5),cyc(0.8)); cu.uVK.value.set(cyc(0.3),cyc(1.1),cyc(0.15));
  const fu=finalMat.uniforms; fu.uFxaa.value=P.fxaa; fu.uVig.value=P.vignette; fu.uScan.value=P.vhsScan; fu.uNoise.value=P.vhsNoise; fu.uGrain.value=P.grain;
  fu.uBits.value=P.bits; fu.uDither.value=P.dither; fu.uSeed.value=Math.floor(tw*4096); fu.uPx.value.set(1/W,1/H);
  ssrMat.uniforms.uSSRK.value=P.ssr; cu.uSSROn.value=G.uSSROn.value; cu.uVolOn.value=P.volQ&&P.shafts>0.001?1:0;
  const vu=volMat.uniforms; vu.uVolDens.value=P.shafts*0.004*(1+P.rain*1.3+P.haze*0.6+P.fog*60); vu.uSunK.value=0.8*(P.sunK??1); vu.uLocalK.value=0.8*(P.localK??1); vu.uVolG.value=0.6;
  fu.uSharp.value=0;
  cu.uCSOn.value=contactOn()?1:0; updateContact(W,H);
  updateDof(tw);
}
