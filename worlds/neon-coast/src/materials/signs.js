import * as THREE from 'three';
import { P } from '../core/params.js';
import { pnoise } from '../core/rng.js';
import { cyc } from '../core/clock.js';
import { smooth } from '../core/math.js';
import { M } from './factory.js';

/** Sign brightness at loop time t (0–1). @typedef {(t: number) => number} Glow */
/** @typedef {{m: THREE.ShaderMaterial, fn: Glow, k: number, base: THREE.Color}} Sign */

/** Emissive signs and tubes, driven once per frame by a loop-safe intensity function. */
export const SIGNS = /** @type {Sign[]} */ ([]);
const WHITE=new THREE.Color(1,1,1);

/**
 * A textured sign: the texture's colour, scaled by `fn(t) * k`.
 * @param {THREE.Texture} tex
 * @param {Glow} fn
 * @param {number} [k]
 * @param {{alphaTest?: number, side?: THREE.Side, tile?: number | number[]}} [o]
 */
export function signMat(tex,fn,k=2.4,o={}){const m=M({map:tex,color:'#000000',alphaTest:o.alphaTest??0.35,unlit:1,side:o.side,tile:o.tile});SIGNS.push({m,fn,k,base:WHITE});return m}
/**
 * A plain neon tube of one colour.
 * @param {THREE.ColorRepresentation} hex
 * @param {Glow} fn
 * @param {number} [k]
 */
export function tubeMat(hex,fn,k=2.2){const m=M({color:'#000000',unlit:1});SIGNS.push({m,fn,k,base:new THREE.Color(hex)});return m}

// neon behaviours (pure functions of the loop clock)
/** Soft, slow brightness wobble. @param {number} seed @returns {Glow} */
export const hum=seed=>t=>P.neon*(1-P.neonFlicker*0.16*pnoise(t,cyc(11),seed));
/** Bursts of fast flicker. @param {number} seed @returns {Glow} */
export const buzz=seed=>t=>{const burst=smooth(0.52,0.6,pnoise(t,cyc(2.2),seed));const fl=pnoise(t,cyc(55),seed+1)>0.5?1:0.06;return P.neon*(1-P.neonFlicker*burst*(1-fl))};
/** Occasional near-blackouts. @param {number} seed @returns {Glow} */
export const dropout=seed=>t=>P.neon*(1-P.neonFlicker*0.9*smooth(0.68,0.74,pnoise(t,cyc(1.3),seed)));
/** No flicker. @type {Glow} */
export const steady=()=>P.neon;
