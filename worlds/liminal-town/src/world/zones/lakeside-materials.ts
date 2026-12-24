import { psxMaterial } from '../../engine/psx-material';
import { toTexture, type TextureSet } from '../textures';
import { drawLakesideTexture } from './lakeside-textures';

/**
 * What the overlook is made of, beyond the town's own materials. Kept few: each is one more
 * draw call from any view of the overlook.
 */
export function createLakesideMaterials(textures: TextureSet) {
  return {
    /** Packed earth for the trail's last stretch: the forest trail's own dirt. */
    earth: psxMaterial({ map: textures.dirt, tile: 1.6, wet: true }),
    /** The guardrail: galvanised steel, gone dull. */
    rail: psxMaterial({ map: textures.metal, tile: 1, color: '#9a9c9a', wet: true }),
    notice: psxMaterial({ map: toTexture(drawLakesideTexture('notice')) }),
    /**
     * The lone figure (DESIGN §11): unlit, so no lamp ever shows a face or a coat's colour, in a
     * near-black close to the fog-shadowed ambient. The fog still takes him with distance.
     */
    figure: psxMaterial({ color: '#17181b', unlit: true }),
  };
}

export type LakesideMaterials = ReturnType<typeof createLakesideMaterials>;
