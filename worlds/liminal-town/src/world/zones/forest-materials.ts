import { DoubleSide } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { wireMaterial } from '../../engine/special-materials';
import { toTexture, type TextureSet } from '../textures';
import { drawForestTexture } from './forest-textures';

/**
 * What the forest's trail and cut are made of, beyond the town's own materials. Kept few: each
 * is one more draw call from any view of the forest.
 */
export function createForestMaterials(textures: TextureSet) {
  return {
    /** Packed earth, the prototype's own dirt colour: the trail and the cut's track. */
    earth: psxMaterial({ map: textures.dirt, tile: 1.6, wet: true }),
    /** The bench and the sign's frame: the town's wood, weathered grey-green. */
    oldWood: psxMaterial({ map: textures.wood, tile: 1, color: '#d4d8c6' }),
    trailMap: psxMaterial({ map: toTexture(drawForestTexture('trailMap')) }),
    /** The yard lamp's lens: dark until its light is on. */
    yardLens: psxMaterial({ color: '#202020' }),
    /** Every low bush in the cut as one mesh, each swaying from its own foot (as the park's trees). */
    scrub: psxMaterial({ map: textures.foliage, alphaTest: 0.5, sway: 0.7, swayBase: true, twoSided: true, side: DoubleSide }),
    wires: wireMaterial('#151515'),
  };
}

export type ForestMaterials = ReturnType<typeof createForestMaterials>;

/** The ferns: in the clutter layer, so made with it. */
export function createFernMaterial() {
  return psxMaterial({ map: toTexture(drawForestTexture('fern')), alphaTest: 0.5, sway: 0.5, swayBase: true, twoSided: true, side: DoubleSide });
}
