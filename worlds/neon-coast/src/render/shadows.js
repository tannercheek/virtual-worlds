// Key-light shadows: 3 cascades side by side in one depth atlas (or the single PS3 map), texel-snapped so they never swim.
// PS4 lite live frames use 2 cascades (tiles 0 and 1) and redraw the far one every other frame; exports always draw all 3.
// main.js calls initShadows() once, after initRenderer(). Moved verbatim from the prototype script (PLAN step 1.7).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { D2R } from '../core/math.js';
import { G, bindShadowAtlas } from '../core/uniforms.js';
import { NOSHADOW, scene } from '../world/refs.js';
import { cam } from './camera.js';
import { renderer } from './renderer.js';

// key-light shadows: up to 3 cascades side by side in one depth atlas, hardware-filtered comparisons
const CAS=3;
/** One cascade tile, in texels (2048, or less if the GPU's texture limit is smaller). */
export let SHADOW_SIZE=2048;
/** @param {number} w @param {number} h */
const mkDepth=(w,h)=>{const d=new THREE.DepthTexture(w,h);d.type=THREE.UnsignedIntType;d.compareFunction=THREE.LessEqualCompare;d.minFilter=d.magFilter=THREE.LinearFilter;return d};
/** @type {THREE.WebGLRenderTarget} */ let shadowRT;
/** @type {THREE.WebGLRenderTarget} */ let dummyRT;

/** Make the shadow atlas and point the shared uniforms at it. */
export function initShadows(){
  SHADOW_SIZE=Math.min(2048,Math.floor(renderer.capabilities.maxTextureSize/CAS));
  shadowRT=new THREE.WebGLRenderTarget(SHADOW_SIZE*CAS,SHADOW_SIZE,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:true});
  shadowRT.depthTexture=mkDepth(SHADOW_SIZE*CAS,SHADOW_SIZE);
  dummyRT=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true}); dummyRT.depthTexture=mkDepth(1,1);
  renderer.setRenderTarget(dummyRT); renderer.clear(); renderer.setRenderTarget(null);
  bindShadowAtlas(shadowRT.depthTexture,SHADOW_SIZE,CAS);
}

const shCam=new THREE.OrthographicCamera(-80,80,80,-80,1,700), _c=new THREE.Vector3(), _f=new THREE.Vector3();
const CAS_SPLITS=[0,14,48,170], LITE_SPLITS=[0,20,170];
/** Tile 1 holds a far cascade from an earlier PS4 lite frame, so the next lite frame may reuse it. */
let liteFar=false, liteN=0;
/** Make the next PS4 lite frame redraw its far cascade (after a cut, so it never shows the old view's shadows). */
export function dropFarCascade(){liteFar=false;liteN=0}
/** @param {number} i cascade @param {number} R half-size in metres @param {THREE.Vector3} center @param {boolean} legacy single PS3 map */
function fitCascade(i,R,center,legacy){
  const kd=G.uKeyDir.value; shCam.position.copy(kd); shCam.up.set(0,1,0); shCam.lookAt(0,0,0); shCam.updateMatrixWorld();
  const e=shCam.matrixWorld.elements, tex=2*R/SHADOW_SIZE, u=center.x*e[0]+center.y*e[1]+center.z*e[2], v=center.x*e[4]+center.y*e[5]+center.z*e[6], du=Math.round(u/tex)*tex-u, dv=Math.round(v/tex)*tex-v;
  center.x+=e[0]*du+e[4]*dv; center.y+=e[1]*du+e[5]*dv; center.z+=e[2]*du+e[6]*dv;
  shCam.position.copy(center).addScaledVector(kd,350); shCam.lookAt(center);
  shCam.left=-R;shCam.right=R;shCam.top=R;shCam.bottom=-R;shCam.updateProjectionMatrix();shCam.updateMatrixWorld();
  G.uShadowMats.value[i].multiplyMatrices(shCam.projectionMatrix,shCam.matrixWorldInverse);
  G.uCasInfo.value[i].set(legacy?0.08:tex*1.6,legacy?0.00022:Math.max(0.00005,tex*1.4/699),tex,0);
  shadowRT.viewport.set(i*SHADOW_SIZE,0,SHADOW_SIZE,SHADOW_SIZE); shadowRT.scissor.set(i*SHADOW_SIZE,0,SHADOW_SIZE,SHADOW_SIZE); shadowRT.scissorTest=true;
  renderer.setRenderTarget(shadowRT); renderer.render(scene,shCam);
}
/**
 * Render the key-light depth for this frame (skipped when shadows are off or the key light is dark).
 * @param {boolean} [lite] PS4 lite live frame: 2 cascades, the far one redrawn every other frame
 */
export function shadowPass(lite=false){
  const kc=G.uKeyCol.value, on=P.shadowStr>0.001&&kc.r+kc.g+kc.b>0.05;
  G.uShadowOn.value=on?P.shadowStr:0; if(!on){dropFarCascade();return}
  const nC=P.cascades>=3?(lite?2:3):1; G.uCasN.value=nC;
  const keepFar=nC===2&&liteFar&&(++liteN&1)===1; if(nC!==2)dropFarCascade(); else liteFar=true;
  const snap=G.uSnap.value; G.uSnap.value=0; G.uShadowPass.value=1; G.uShadowMap.value=dummyRT.depthTexture;
  for(const o of NOSHADOW){o.userData.v=o.visible;o.visible=false}
  cam.getWorldDirection(_f);
  if(nC===1){ const R=80; const f=_f.clone(); f.y=0; if(f.lengthSq()<1e-4)f.set(0,0,-1); f.normalize();
    _c.copy(cam.position).addScaledVector(f,R*0.7); _c.y=Math.max(0,cam.position.y-3)*0.5; fitCascade(0,R,_c,true); }
  else{ const tH=Math.tan(cam.fov*D2R/2), tW=tH*cam.aspect, q=tW*tW+tH*tH, S=nC===2?LITE_SPLITS:CAS_SPLITS;
    for(let i=0;i<nC;i++){ if(keepFar&&i===nC-1)continue;   // its depth tile and matrix stay from the frame before
      const a=S[i], b=S[i+1]; let c=(a+b)*(1+q)/2, r;
      if(c>=b){c=b;r=b*Math.sqrt(q)}else r=Math.sqrt(b*b*q+(b-c)*(b-c));
      _c.copy(cam.position).addScaledVector(_f,c); fitCascade(i,r*1.04,_c,false); } }
  shadowRT.scissorTest=false; shadowRT.viewport.set(0,0,SHADOW_SIZE*CAS,SHADOW_SIZE);
  for(const o of NOSHADOW)o.visible=o.userData.v;
  G.uShadowPass.value=0; G.uSnap.value=snap; G.uShadowMap.value=shadowRT.depthTexture;
}
