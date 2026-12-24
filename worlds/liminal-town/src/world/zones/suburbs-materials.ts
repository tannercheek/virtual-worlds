import { DoubleSide } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { wireMaterial } from '../../engine/special-materials';
import { toTexture, type TextureSet } from '../textures';
import { drawSuburbsTexture } from './suburbs-textures';

/**
 * What the suburbs are made of, beyond the town's own materials. Kept few: the suburbs merge
 * as one piece, so each is one more draw call from any view of them.
 */
export function createSuburbsMaterials(textures: TextureSet) {
  return {
    /** Stretched once over each door. */
    garageDoor: psxMaterial({ map: toTexture(drawSuburbsTexture('garageDoor')) }),
    /** Every lit porch lamp: all steady, so they share one glow (as the motel's do). */
    porchLens: psxMaterial({ color: '#202020' }),
    /** The one window with a TV on behind it: only its glow shows, through the blinds. */
    tvWindow: psxMaterial({ map: textures.windowPane, color: '#000000' }),
    /** The bare bulb in the half-open garage: dark until its light is on. */
    garageBulb: psxMaterial({ color: '#202020' }),
    /** Every yard tree's leaves as one mesh, each tree swaying from its own foot (as the park's). */
    broadleaves: psxMaterial({ map: textures.foliage, alphaTest: 0.5, sway: 1, swayBase: true, twoSided: true, side: DoubleSide }),
    wires: wireMaterial('#151515'),
  };
}

export type SuburbsMaterials = ReturnType<typeof createSuburbsMaterials>;
