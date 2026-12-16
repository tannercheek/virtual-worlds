// One frame: the per-frame state (update), sub-pixel jitter and TAA history, and renderAt(), which the live view,
// exports and the test hooks all go through. Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { pnoise } from '../core/rng.js';
import { cyc } from '../core/clock.js';
import { smooth, D2R } from '../core/math.js';
import { G } from '../core/uniforms.js';
import { SIGNS } from '../materials/signs.js';
import { updateLights } from '../lights/pick.js';
import { updateHalos } from '../lights/halos.js';
import { DYN } from '../world/refs.js';
import { blobMat } from '../world/blobs.js';
import { updateTraffic } from '../world/traffic.js';
import { updateScreens } from '../world/screens.js';
import { spinFan } from '../world/fan.js';
import { updateSearchlights } from '../world/searchlights.js';
import { updateWater } from '../world/water.js';
import { updateSky } from '../world/sky.js';
import { updateWeather } from '../world/weather.js';
import { updateGlass } from '../world/glass.js';
import { cam, VIEW, applyCamMove } from './camera.js';
import { shadowPass, dropFarCascade } from './shadows.js';
import { gpu } from './perf.js';
import { PU, pass, renderScene, updatePost, brightMat, ssrMat, taaMat, accMat, finalMat } from './post.js';
import { renderer, W, H, rtLDR, rtHist, rtAcc, sizeTargets } from './renderer.js';

/* ---------------- per-frame uniform update ---------------- */
const tmp=new THREE.Color();
/**
 * Set everything that changes over the loop: shared uniforms, lights, signs, the animated world and post settings.
 * @param {number} t01 loop time (wrapped into 0–1)
 */
export function update(t01){
  const tw=((t01%1)+1)%1, L=P.loop;   // the loop clock: everything below is a pure function of tw
  G.uT.value=tw; G.uSnap.value=P.snap; G.uAffine.value=P.affine; G.uPerPixel.value=P.pixel; G.uBumpOn.value=P.smoothTex;
  G.uFogColor.value.set(P.fogColor); G.uSkyMid.value.set(P.skyMid); G.uSkyTop.value.set(P.skyTop);
  G.uFogDensity.value=P.fog; G.uHaze.value=P.haze; G.uHazeH.value=P.hazeHeight;
  const az=P.sunAz*D2R, el=P.sunElev*D2R, mel=P.moonElev*D2R;
  G.uSunDir.value.set(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el));
  G.uMoonDir.value.set(Math.cos(az+0.35)*Math.cos(mel),Math.sin(mel),Math.sin(az+0.35)*Math.cos(mel));
  G.uSunTop.value.set(P.sunTop); G.uSunBot.value.set(P.sunBottom); G.uSunGlow.value=P.sunGlow;
  G.uSunVis.value=smooth(-P.sunSize-1,-P.sunSize*0.2,P.sunElev); G.uSunSize.value=P.sunSize*D2R; G.uSunStripes.value=P.sunStripes;
  G.uMoon.value=P.moon; G.uStars.value=P.stars; G.uMount.value=P.mountains; G.uSkyline.value=P.skyline;
  G.uAmbient.value.set(P.ambientColor).multiplyScalar(P.ambient);
  G.uGround.value.copy(G.uAmbient.value).multiplyScalar(0.42).add(tmp.set(P.fogColor).multiplyScalar(0.06*P.ambient));
  const kd=P.sunElev>-3?G.uSunDir.value:G.uMoonDir.value; G.uKeyDir.value.set(kd.x,Math.max(kd.y,0.12),kd.z).normalize();
  G.uKeyCol.value.set(P.keyColor).multiplyScalar(P.key);
  const k1=Math.max(1,Math.round(L*0.45));let k2=Math.max(1,Math.round(L*1.05));if(k2===k1)k2++;let k3=Math.max(1,Math.round(L*2.3));if(k3===k2)k3++;
  G.uWindK.value.set(k1,k2,k3); G.uWind.value=P.wind*1.6; G.uWet.value=P.wet; G.uLitFrac.value=P.windows; G.uTanHalf.value=Math.tan(P.fov*D2R/2);
  G.uRainAmt.value=P.rain; G.uPudK.value=cyc(1.3);
  G.uPBR.value=P.pbr; G.uSSROn.value=P.ssr>0.001&&P.pbr?1:0; G.uWaterFlag.value=G.uSSROn.value; G.uDetailOn.value=P.pbr?1:0;
  updateLights(tw,cam.position);
  updateHalos();
  for(const s of SIGNS)s.m.uniforms.uEmissive.value.copy(s.base).multiplyScalar(s.fn(tw)*s.k);
  const em=(/** @type {THREE.ShaderMaterial} */ m,/** @type {THREE.ColorRepresentation} */ hex,/** @type {number} */ k)=>m.uniforms.uEmissive.value.set(hex).multiplyScalar(k);
  em(DYN.headA,P.lampA,2.2*P.lamp); em(DYN.headB,P.lampB,2.2*P.lamp); em(DYN.globeA,P.lampA,1.8*P.lamp); em(DYN.globeB,P.lampB,1.8*P.lamp); em(DYN.headWarm,'#ffa050',2*P.lamp);
  em(DYN.headOn,'#fff4dc',3*Math.max(P.lamp,0.6)); em(DYN.tailOn,'#ff1828',2.2);
  DYN.lobby.uniforms.uEmissive.value.setScalar(0.85*P.interior); DYN.kioskIn.uniforms.uEmissive.value.setScalar(1.1*P.interior);
  em(DYN.fluoro,'#dfffea',1.7*P.lamp); em(DYN.fluoroBad,'#dfffea',1.7*P.lamp*(1-0.85*P.neonFlicker*smooth(0.66,0.72,pnoise(tw,cyc(1.7),44))));
  em(DYN.lamp,'#ffc890',1.8*P.interior); em(DYN.pendant,'#ffc890',1.8*P.interior); em(DYN.arcTube,'#b070ff',0.9*P.interior); em(DYN.phone,'#4fb8ff',1.4*P.neon); em(DYN.ice,'#8fe8ff',1.2*P.interior);
  DYN.bottles.uniforms.uEmissive.value.setScalar(1.25*P.interior); DYN.juke.uniforms.uEmissive.value.setScalar(1.4*P.interior*(0.85+0.15*Math.sin(Math.PI*2*tw*cyc(0.5))));
  DYN.ad.uniforms.uEmissive.value.setScalar(1.2*P.interior); DYN.marquee.uniforms.uEmissive.value.setScalar(1.6*P.interior);
  DYN.motel.uniforms.uEmissive.value.setScalar(1.5*P.neon*(1-P.neonFlicker*0.12*pnoise(tw,cyc(9),23)));
  DYN.billboard.uniforms.uEmissive.value.setScalar(1.7*P.neon); DYN.billboard.uniforms.uOff.value.x=(tw*cyc(0.12))%1;
  updateTraffic(); updateScreens(); spinFan(tw); updateSearchlights(tw); updateWater(); updateSky(cam.position);
  updateWeather(cam.position,H); updateGlass();
  blobMat.uniforms.uShadow.value=P.shadows*(1-0.45*Math.min(1,P.shadowStr)); blobMat.uniforms.uFade.value=P.contact>0.001?Math.min(1,P.contact):0;   // contact shadows replace the blobs that have an AO proxy
  updatePost(tw);
  cam.fov=P.fov; cam.updateProjectionMatrix();
}

// sub-pixel jitter: TAA in the live view, and a fixed Halton set per frame for exports (loop-safe)
/** @param {number} i @param {number} b */
const HALTON=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
let jx=0,jy=0,frameNo=0,taaValid=false,histI=0; const prevVP=new THREE.Matrix4();
/** Drop the TAA history (after a cut, a resize or an export). */
export function resetTAA(){taaValid=false;dropFarCascade()}
function applyJitter(){cam.updateMatrixWorld();if(jx||jy){const e=cam.projectionMatrix.elements;e[8]+=2*jx/W;e[9]+=2*jy/H;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()}
  PU.uProj.value.copy(cam.projectionMatrix);PU.uProjInv.value.copy(cam.projectionMatrixInverse);PU.uCamWorld.value.copy(cam.matrixWorld);PU.uCamPos.value.copy(cam.position)}
/**
 * Render one frame to the canvas.
 * @param {number} t01 loop time, 0–1
 * @param {number} _frameIdx frame number (unused; kept for the callers' signature)
 * @param {number} [samples]
 */
export function renderAt(t01,_frameIdx,samples){
  renderer.info.reset();
  const bp=cam.position.clone(), N=Math.max(1,Math.round(P.loop*P.fps)), accum=samples!==undefined, K=accum?Math.max(1,samples|0):1, useTAA=!accum&&P.taa>0, lite=!accum&&P.lite>0;   // PS4 lite is live only: exports render every effect in full
  for(let k=0;k<K;k++){
    const t=accum&&K>1?t01+((k+0.5)/K-0.5)*P.motionBlur/N:t01, tw=((t%1)+1)%1;
    cam.position.copy(bp); applyCamMove(tw); update(t);
    if(accum&&K>1){jx=HALTON(k+1,2)-0.5;jy=HALTON(k+1,3)-0.5}
    else if(useTAA){const i=(frameNo%8)+1;jx=HALTON(i,2)-0.5;jy=HALTON(i,3)-0.5}else{jx=jy=0}
    applyJitter(); PU.uFrame.value=accum?k:(useTAA?frameNo%16:0);
    if(k===0)gpu('shadows',()=>shadowPass(lite));
    renderScene(lite); if(window.__dbgHook)window.__dbgHook(k);
    if(accum&&K>1){renderer.autoClear=false;renderer.setRenderTarget(rtAcc);if(k===0){renderer.setClearColor(0x000000,0);renderer.clear()}
      accMat.uniforms.uW.value=1/K;pass(accMat,rtAcc);renderer.autoClear=true}
  }
  let src=rtLDR;
  if(accum&&K>1)src=rtAcc;
  else if(useTAA){const tu=taaMat.uniforms;tu.tHist.value=rtHist[histI].texture;tu.uPrevVP.value.copy(prevVP);tu.uPx.value.set(1/W,1/H);tu.uAlpha.value=taaValid?0.1:1;
    histI^=1;gpu('taa',()=>pass(taaMat,rtHist[histI]));src=rtHist[histI]}
  const fu=finalMat.uniforms; fu.tL.value=src.texture; fu.uFxaa.value=src===rtLDR?P.fxaa:0; fu.uSharp.value=src===rtLDR?0:P.sharpen;
  gpu('final',()=>pass(finalMat,null));
  prevVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); taaValid=useTAA; frameNo++;
  cam.position.copy(bp); cam.rotation.set(VIEW.pitch,VIEW.yaw,0,'YXZ'); cam.updateProjectionMatrix();
}

/** Change the render size (height; width is 16:9). @param {number|string} h */
export function resize(h){
  sizeTargets(h);
  brightMat.uniforms.uTexel.value.set(1/W,1/H); ssrMat.uniforms.uTexel.value.set(1/W,1/H); renderer.setSize(W,H,false); G.uRes.value.set(W,H); resetTAA();
}
