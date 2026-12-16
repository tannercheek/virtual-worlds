import * as THREE from 'three';
import { G } from '../core/uniforms.js';
import { lerp } from '../core/math.js';
import { VS, FS } from './chunks.js';

/**
 * Options for `M()`. Flags take 1 (or true) to switch on.
 * @typedef {object} MatOpts
 * @property {THREE.Texture} [map] base colour; its `userData.nrm` is used as the normal map
 * @property {THREE.Texture} [map2] terrain: second layer (sand)
 * @property {THREE.Texture} [map3] terrain: third layer (grass)
 * @property {THREE.ColorRepresentation} [color]
 * @property {THREE.ColorRepresentation} [emissive]
 * @property {number | number[]} [tile] UV repeat, one number or [u, v]
 * @property {number | boolean} [interior] lit by the interior lights; outdoor lights leak in at `uLeak`
 * @property {number | boolean} [wet] gets puddles, ripples and wet gloss in rain
 * @property {number} [alphaTest]
 * @property {number | boolean} [twoSided] two-sided lighting (pair with `side`)
 * @property {number | boolean} [unlit] colour = texture × colour + emissive, no lighting
 * @property {number} [gloss] legacy (non-PBR) specular strength
 * @property {number} [shin] legacy specular exponent
 * @property {number} [env] extra environment reflection
 * @property {number} [opacity] below 1 makes it transparent (see `keepAlpha`)
 * @property {number} [bump] normal-map strength
 * @property {number} [rough] PBR roughness; derived from gloss and shin if left out
 * @property {number} [metal]
 * @property {number} [spec] scales F0
 * @property {number} [ssr] screen-space reflection mask
 * @property {number} [detail] detail-normal strength; 0.22 when bumped, if left out
 * @property {THREE.Side} [side]
 * @property {number | boolean} [decal] polygon offset, so it draws over coplanar geometry
 * @property {number | boolean} [windows] shader variant: lit windows (`aWin`)
 * @property {number | boolean} [tower] shader variant: procedural tower windows (`aTw`)
 * @property {number | boolean} [terrain] shader variant: three-layer blend (`aW`)
 * @property {number | boolean} [sway] shader variant: palm wind (`aSway`)
 * @property {number | boolean} [curtain] shader variant: curtain wind (`aCur`)
 */

/** Default textures for `M()`: `white`, `flatN` and `detailN`. Set by `bindTextures`. */
let TX = /** @type {Record<string, THREE.Texture>} */ ({});

/**
 * Give `M()` its default textures. Call once, right after `makeTextures()` and before any `M()`.
 * @param {Record<string, THREE.Texture>} tx
 */
export function bindTextures(tx){ TX = tx; }

const VARIANTS = /** @type {const} */ (['windows','tower','terrain','sway','curtain']);

/**
 * Transparent materials must not overwrite the wet-reflection mask stored in alpha.
 * @template {THREE.Material} T
 * @param {T} m
 * @param {boolean} [additive]
 * @returns {T}
 */
export function keepAlpha(m,additive){
  m.transparent=true;m.depthWrite=false;m.blending=THREE.CustomBlending;m.blendEquation=THREE.AddEquation;m.blendEquationAlpha=THREE.AddEquation;
  m.blendSrc=additive?THREE.OneFactor:THREE.SrcAlphaFactor;m.blendDst=additive?THREE.OneFactor:THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha=THREE.ZeroFactor;m.blendDstAlpha=THREE.OneFactor;return m;
}

/**
 * The world material: one shader for every surface, switched by uniforms and a few variants.
 * @param {MatOpts} [o]
 */
export function M(o={}){
  const tile=Array.isArray(o.tile)?o.tile:[o.tile||1,o.tile||1], /** @type {Record<string, string>} */ defs={};
  for(const d of VARIANTS) if(o[d]) defs[d.toUpperCase()]='';
  const m=new THREE.ShaderMaterial({
    uniforms:{...G, uMap:{value:o.map||TX.white}, uMap2:{value:o.map2||TX.white}, uMap3:{value:o.map3||TX.white},
      uColor:{value:new THREE.Color(o.color??'#ffffff')}, uEmissive:{value:new THREE.Color(o.emissive??'#000000')},
      uTile:{value:new THREE.Vector2(tile[0],tile[1])}, uOff:{value:new THREE.Vector2()}, uInterior:{value:o.interior?1:0}, uWetable:{value:o.wet?1:0},
      uAlphaTest:{value:o.alphaTest||0}, uTwoSided:{value:o.twoSided?1:0}, uUnlit:{value:o.unlit?1:0},
      uGloss:{value:o.gloss||0}, uShin:{value:o.shin||24}, uEnv:{value:o.env||0}, uOpacity:{value:o.opacity??1}, uBump:{value:o.bump||0},
      uRough:{value:o.rough??(o.gloss?Math.min(1,Math.max(0.08,lerp(0.8,Math.sqrt(2/((o.shin||24)+2)),Math.min(1,o.gloss)))):0.85)}, uMetal:{value:o.metal||0}, uSpec:{value:o.spec??1}, uSSRk:{value:o.ssr||0},
      uDetail:{value:o.detail??(o.bump?0.22:0)}, uDetailMap:{value:TX.detailN},
      uNMap:{value:(o.map&&o.map.userData.nrm)||TX.flatN}, uNMap2:{value:(o.map2&&o.map2.userData.nrm)||TX.flatN}, uNMap3:{value:(o.map3&&o.map3.userData.nrm)||TX.flatN}},
    vertexShader:VS, fragmentShader:FS, side:o.side??THREE.FrontSide, defines:defs
  });
  if(o.opacity!==undefined&&o.opacity<1) keepAlpha(m);
  if(o.decal){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-4}
  return m;
}
