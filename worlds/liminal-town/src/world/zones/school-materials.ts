import { DoubleSide } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { toTexture, type TextureSet } from '../textures';
import { labelTexture } from '../textures/labels';
import { drawSchoolTexture } from './school-textures';

/**
 * What the school is made of, beyond the town's own materials. Kept few: each is one more draw
 * call from any view of it, where the town's own merge with downtown's (D52). Lit faces get a dark base, so
 * only their glow shows, and each glow has a material of its own.
 */
export function createSchoolMaterials(textures: TextureSet) {
  return {
    /** The lot's mercury lamps: both steady, so they share one glow. */
    mercuryLens: psxMaterial({ color: '#202020' }),
    /** The tube under the entrance canopy. */
    entranceTube: psxMaterial({ color: '#202020' }),
    /** The one classroom with its light on: only its glow shows, through the blinds. */
    litClassroom: psxMaterial({ map: textures.windowPane, color: '#000000' }),
    /** Raised letters on a concrete lintel: DESIGN §9 allows SCHOOL. */
    schoolName: psxMaterial({
      map: labelTexture('SCHOOL', { width: 64, height: 16, paint: '#8e8a80', ink: '#3a3836', size: 12 }),
    }),
    scoreboard: psxMaterial({ map: toTexture(drawSchoolTexture('scoreboard')) }),
    /** The schoolyard trees' leaves as one mesh, each tree swaying from its own foot (as the park's). */
    broadleaves: psxMaterial({ map: textures.foliage, alphaTest: 0.5, sway: 1, swayBase: true, twoSided: true, side: DoubleSide }),
  };
}

export type SchoolMaterials = ReturnType<typeof createSchoolMaterials>;
