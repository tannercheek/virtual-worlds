// The ocean: swell, ripples, foam, sky reflection and the optional neon grid. The SSR pass reuses its normal.
// Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { cyc } from '../core/clock.js';
import { G } from '../core/uniforms.js';
import { LIGHT_GLSL, SKY_GLSL } from '../materials/chunks.js';
import { NOSHADOW, scene } from './refs.js';

/** Swell height and phase, amplitude by area and the land mask. Needs LIGHT_GLSL first. */
export const WATER_COMMON=`uniform float uWaves; uniform vec2 uWaveK;
float ampAt(vec2 p){ return uWaves*mix(0.06,0.34,smoothstep(58.,110.,p.x))*mix(0.35,1.,smoothstep(-60.,40.,p.x)); }
float swellPh(vec2 p){ return p.x*0.26+6.2831853*uT*uWaveK.x+sin(p.y*0.045)*1.2; }
float swellH(vec2 p){ return sin(swellPh(p))*0.6+sin(p.x*0.13-p.y*0.05+6.2831853*uT*uWaveK.y+1.3)*0.4; }
float landMask(vec2 p){ return (1.-smoothstep(45.,50.,p.x))*smoothstep(-110.,-105.,p.x)*(1.-smoothstep(138.,146.,p.y))*smoothstep(-300.,-290.,p.y); }`;
/** `waterN(p, fade)`: the ocean normal (swell plus ripples). Needs WATER_COMMON first. */
export const WATER_N=`uniform vec3 uRipK;
  vec3 waterN(vec2 p,float fade){ float a=6.2831853*uT; vec2 g=vec2(0.);
    g.x+=cos(swellPh(p))*0.26*0.6*ampAt(p)*3.;
    g+=vec2(0.8,0.6)*cos(dot(p,vec2(0.8,0.6))*0.9+a*uRipK.x)*0.12;
    g+=vec2(-0.5,0.86)*cos(dot(p,vec2(-0.5,0.86))*1.6+a*uRipK.y+1.)*0.09;
    g+=vec2(0.97,-0.25)*cos(dot(p,vec2(0.97,-0.25))*3.3+a*uRipK.z+2.)*0.06;
    g+=vec2(0.3,0.95)*cos(dot(p,vec2(0.3,0.95))*5.7-a*uRipK.z+0.5)*0.04;
    g*=fade*(0.4+uWaves); return normalize(vec3(-g.x,1.,-g.y)); }
`;
/** @type {THREE.ShaderMaterial} the ocean; render/post.js shares its wave uniforms */
export let waterMat;

/** Adds the ocean grid (fine near the coast, coarse far out) to the scene. */
export function buildWater(){
  waterMat=new THREE.ShaderMaterial({uniforms:{...G,uWaves:{value:0.6},uWaveK:{value:new THREE.Vector2(1,1)},uRipK:{value:new THREE.Vector3(1,2,3)},uWaterCol:{value:new THREE.Color('#0b2d3f')},uGrid:{value:0},uGridCol:{value:new THREE.Color('#ff2e97')},uGridK:{value:1}},
    vertexShader:LIGHT_GLSL+WATER_COMMON+`varying vec3 vWP; void main(){ vec4 wp=modelMatrix*vec4(position,1.); wp.y+=swellH(wp.xz)*ampAt(wp.xz)-3.*landMask(wp.xz); vWP=wp.xyz; gl_Position=psxSnap(projectionMatrix*viewMatrix*wp);} `,
    fragmentShader:LIGHT_GLSL+SKY_GLSL+WATER_COMMON+WATER_N+`uniform float uWaterFlag; uniform vec3 uWaterCol; uniform float uGrid; uniform vec3 uGridCol; uniform float uGridK; varying vec3 vWP;
    void main(){
      vec3 V=normalize(cameraPosition-vWP); float dist=length(cameraPosition-vWP);
      vec3 n=waterN(vWP.xz,1.-smoothstep(120.,900.,dist)*0.65);
      vec3 R=reflect(-V,n); R.y=abs(R.y);
      float fr=0.03+0.97*pow(omc(dot(n,V)),5.);
      vec3 S=vec3(0.); vec3 L=pointLights(vWP,n,V,0.,0.,1.5,90.,S);
      vec3 col=mix(uWaterCol*(uAmbient*0.9+uKeyCol*0.25+L*0.35),skyCol(normalize(R)),clamp(fr*1.15+0.1,0.,1.))+S;
      col+=mix(uSunTop,vec3(1.),0.5)*pow(max(dot(R,uSunDir),0.),500.)*uSunVis*4.;
      col+=vec3(0.85,0.85,1.)*pow(max(dot(R,uMoonDir),0.),400.)*uMoon*3.;
      float foam=0.;
      if(vWP.x>40.&&abs(vWP.z)<145.){
        float H=vWP.x<60.?0.6-(vWP.x-30.)*0.02:-(vWP.x-60.)*0.06; float depth=vWP.y-H;
        float crest=smoothstep(0.8,0.98,sin(swellPh(vWP.xz)))*(1.-smoothstep(64.,110.,vWP.x))*smoothstep(55.,63.,vWP.x);
        float brk=vnoise(vec2(vWP.z*0.35,vWP.x*0.5));
        foam=max((1.-smoothstep(0.0,0.06,depth))*(0.55+0.45*brk),crest*smoothstep(0.3,0.7,brk))*min(1.,uWaves*1.6+0.2);
      }
      col=mix(col,vec3(0.92,0.9,0.95)*(uAmbient*1.1+uKeyCol*0.6+L*0.6+0.06),foam);
      if(uGrid>0.){ vec2 gp=vWP.xz/14.+vec2(uT*uGridK,0.); vec2 g2=abs(fract(gp-0.5)-0.5)/max(fwidth(gp),vec2(1e-4)); float ln=1.-min(min(g2.x,g2.y),1.);
        float gm=max(smoothstep(64.,78.,vWP.x),1.-smoothstep(-130.,-114.,vWP.x))*(1.-smoothstep(250.,1500.,dist)); col+=uGridCol*ln*gm*uGrid*1.8; }
      float f=fogAmt(dist,vWP.y); col=mix(col,hazeCol(-V),f);
      gl_FragColor=vec4(col,(1.-foam)*(1.-f)+uWaterFlag);
    }`});
  // grid lines: `fine` spacing between a and b, coarser away from them
  {const ax=(/** @type {number} */ lo,/** @type {number} */ hi,/** @type {number} */ a,/** @type {number} */ b,/** @type {number} */ fine)=>{const r=[];let x=lo;while(x<hi){r.push(x);const d=x<a?a-x:x>b?x-b:0;x+=Math.min(150,fine+d*0.12)}r.push(hi);return r};
   const xs=ax(-2000,2000,25,150,2.5),zs=ax(-2000,2000,-300,200,4),pos=[],idx=[];
   for(const z of zs)for(const x of xs)pos.push(x,0,z);
   const nx=xs.length;for(let j=0;j<zs.length-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx.push(a,c,b,b,c,d)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);const m=new THREE.Mesh(g,waterMat);m.frustumCulled=false;scene.add(m);NOSHADOW.push(m)}
}

/** Per frame: wave strength and whole-cycle rates, and the grid. */
export function updateWater(){
  const wu=waterMat.uniforms; wu.uWaves.value=P.waves; wu.uWaveK.value.set(cyc(0.14),cyc(0.09)); wu.uRipK.value.set(cyc(0.35),cyc(0.5),cyc(0.8));
  wu.uGrid.value=P.synthGrid; wu.uGridCol.value.set(P.lampB); wu.uGridK.value=cyc(0.08);
}
