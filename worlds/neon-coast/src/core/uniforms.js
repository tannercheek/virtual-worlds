import './linear.js';
import * as THREE from 'three';

/** Lights per frame: the nearest NO outdoor and NI interior lights. */
export const NO=20, NI=8;
const v3=()=>new THREE.Vector3(), c3=()=>new THREE.Color(0,0,0);
/**
 * The uniforms every world shader shares. Materials spread them (`{...G}`), which copies the
 * `{value}` objects, so a change here reaches every material.
 */
export const G={
  uRes:{value:new THREE.Vector2(1280,720)}, uSnap:{value:0}, uAffine:{value:0}, uPerPixel:{value:1},
  uFogColor:{value:c3()}, uSkyMid:{value:c3()}, uSkyTop:{value:c3()}, uFogDensity:{value:0.004}, uHaze:{value:0.3}, uHazeH:{value:12},
  uSunDir:{value:new THREE.Vector3(1,0.07,0)}, uSunTop:{value:c3()}, uSunBot:{value:c3()}, uSunGlow:{value:0.6}, uSunVis:{value:1}, uSunSize:{value:0.15}, uSunStripes:{value:7},
  uMoonDir:{value:new THREE.Vector3(1,0.4,0)}, uMoon:{value:0}, uStars:{value:0.2}, uMount:{value:0.6}, uSkyline:{value:0.5},
  uAmbient:{value:c3()}, uGround:{value:c3()}, uKeyDir:{value:new THREE.Vector3(0,1,0)}, uKeyCol:{value:c3()},
  uLPos:{value:Array.from({length:NO},v3)}, uLCol:{value:Array.from({length:NO},c3)}, uLRange:{value:new Array(NO).fill(1)}, uLDir:{value:Array.from({length:NO},()=>new THREE.Vector4(0,0,0,-1))},
  uIPos:{value:Array.from({length:NI},v3)}, uICol:{value:Array.from({length:NI},c3)}, uIRange:{value:new Array(NI).fill(1)},
  uT:{value:0}, uWindK:{value:new THREE.Vector3(3,6,13)}, uWind:{value:0.5}, uWindDir:{value:new THREE.Vector3(-1,0,0.25).normalize()},
  uWet:{value:0}, uLeak:{value:0.35}, uLitFrac:{value:0.3}, uTanHalf:{value:0.5},
  uShadowMap:{value:/** @type {THREE.DepthTexture | null} */ (null)}, uShadowMats:{value:[0,1,2].map(()=>new THREE.Matrix4())}, uCasInfo:{value:[0,1,2].map(()=>new THREE.Vector4())}, uCasN:{value:1}, uShadowOn:{value:0},
  uShadowTex:{value:new THREE.Vector2()}, uShadowTile:{value:0},
  uShadowPass:{value:0}, uBumpOn:{value:1}, uRainAmt:{value:0}, uPudK:{value:3}, uPBR:{value:1}, uSSROn:{value:0}, uWaterFlag:{value:0}, uDetailOn:{value:1}
};

/**
 * Point the shared uniforms at the key-light shadow atlas, once the renderer has made it.
 * Call before any material renders.
 * @param {THREE.DepthTexture} depth the atlas depth texture
 * @param {number} tile size of one cascade tile, in texels
 * @param {number} count cascade tiles side by side
 */
export function bindShadowAtlas(depth, tile, count) {
  G.uShadowMap.value = depth;
  G.uShadowTex.value.set(1 / (tile * count), 1 / tile);
  G.uShadowTile.value = 1 / tile;
}
