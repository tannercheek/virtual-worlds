// What the world build shares with main.js: the textures, the material library, the scene and its root group.
// main.js binds them once with bindWorld(), before buildWorld(). Live bindings: importers see the values.

import * as THREE from 'three';

/** @typedef {ReturnType<typeof import('../materials/library.js').makeMaterials>} Materials */

/** @type {Record<string, THREE.Texture>} */ export let TX;
/** @type {Materials['MAT']} */ export let MAT;
/** @type {Materials['PAINTS']} */ export let PAINTS;
/** @type {Materials['CARMAT']} */ export let CARMAT;
/** @type {Materials['DYN']} */ export let DYN;
/** @type {THREE.Scene} the scene: the sky, the ocean, searchlights and weather are added here directly */ export let scene;
/** @type {THREE.Group} the group every static batch is added to */ export let root;
/** Objects the key-light shadow pass hides: sprites, sky, ocean, beams and particles. @type {THREE.Object3D[]} */
export const NOSHADOW=[];

/**
 * @param {Record<string, THREE.Texture>} tx
 * @param {Materials} mats
 * @param {THREE.Scene} sc
 * @param {THREE.Group} group
 */
export function bindWorld(tx, mats, sc, group){
  TX = tx; MAT = mats.MAT; PAINTS = mats.PAINTS; CARMAT = mats.CARMAT; DYN = mats.DYN; scene = sc; root = group;
}
