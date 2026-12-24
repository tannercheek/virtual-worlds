import { DoubleSide } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { toTexture, type TextureSet } from '../textures';
import { drawParkTexture } from './park-textures';

/**
 * What the park is made of, beyond the town's own materials. Kept few: the park merges as one
 * piece, so each is one more draw call from any view of it.
 */
export function createParkMaterials(textures: TextureSet) {
  return {
    /** Every broadleaf in the park as one mesh, each swaying from its own foot (as the forest's pines do). */
    broadleaves: psxMaterial({ map: textures.foliage, alphaTest: 0.5, sway: 1, swayBase: true, twoSided: true, side: DoubleSide }),
    /** Reeds bend less than leaves, from the water up. */
    reeds: psxMaterial({ map: toTexture(drawParkTexture('reeds')), alphaTest: 0.5, sway: 0.6, swayBase: true, twoSided: true, side: DoubleSide }),
    /** A dead lamp's milky globe, unlit: the sidewalk's concrete grey (DESIGN §4.3). */
    deadGlobe: psxMaterial({ color: '#76746e' }),
    /** The lost glove, in the faded red of DESIGN §4.3's first car paint. */
    glove: psxMaterial({ color: '#7a3438' }),
    /** The gazebo's one bulb: dark until the light it goes with is on. */
    gazeboBulb: psxMaterial({ color: '#202020' }),
  };
}

export type ParkMaterials = ReturnType<typeof createParkMaterials>;
