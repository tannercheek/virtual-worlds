import { DoubleSide, type Texture } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { toTexture, type TextureSet } from '../textures';
import { labelTexture } from '../textures/labels';
import { DOWNTOWN_TEXTURES, drawDowntownTexture, type DowntownTextureName } from './downtown-textures';

/**
 * What step 4.1's additions to downtown are made of, beyond the town's own materials: the
 * laundromat's room, the bank's stone and the hall's windows. Colours come from DESIGN §4.3.
 */
export function createDowntownMaterials(t: TextureSet) {
  const tex = Object.fromEntries(
    DOWNTOWN_TEXTURES.map((name) => [name, toTexture(drawDowntownTexture(name))]),
  ) as Record<DowntownTextureName, Texture>;
  const room = (options: Parameters<typeof psxMaterial>[0]) => psxMaterial({ ...options, interior: true });
  return {
    // The laundromat (DESIGN §12: fluorescent inside, sodium outside).
    laundryFloor: room({ map: tex.laundryFloor, tile: 0.6 }),
    laundryWall: room({ map: tex.laundryWall, tile: [2, 3.2] }),
    washerFront: room({ map: tex.washerFront }),
    dryerFront: room({ map: tex.dryerFront }),
    /** The machines' sides and tops: enamelled white, below DESIGN §4.1's 75 %. */
    enamel: room({ color: '#a8a8a0' }),
    /** Moulded chairs and the cart's frame, in two of the faded car paints. */
    chairBlue: room({ color: '#3e4a56' }),
    chairGreen: room({ color: '#5a6a5c' }),
    noticeBoard: room({ map: tex.noticeBoard }),
    soapMachine: room({ map: tex.soapMachine }),
    changeMachine: room({ map: tex.changeMachine }),
    /** Towels, bottle caps and a taped note: the notice board's paper. */
    towel: room({ color: '#b0a890' }),
    /** A soap box in the oldest car's faded red. */
    soapBox: room({ color: '#7a3438' }),
    /** Read from inside it's backwards, as DESIGN §12 suggests for one thing per room. */
    openSign: psxMaterial({
      map: labelTexture('OPEN', { width: 32, height: 16, paint: '#cfc8b4', ink: '#a42020', size: 9 }),
      interior: true,
      side: DoubleSide,
      twoSided: true,
    }),

    // The closed bank: its walls are the sidewalk's concrete in bigger slabs, and its columns,
    // steps and cornice the diner's paler render, so the front reads as dressed stone.
    stone: psxMaterial({ map: t.concrete, tile: 2.4, color: '#f0ece2' }),
    dressedStone: psxMaterial({ map: t.dinerStucco, tile: 2, color: '#dcd8ce', wet: true }),
    hallWindow: psxMaterial({ map: tex.hallWindow }),
    /** The hall's one window left lit: dark until its glow is set each frame. */
    litHallWindow: psxMaterial({ map: tex.hallWindow, color: '#202020' }),
    /** Bare earth round the street trees: the forest trail's dirt, damp and trodden darker. */
    soil: psxMaterial({ map: t.dirt, tile: 1, color: '#8a8276', wet: true }),
    /** The pits' edges: the sidewalk's concrete, a shade paler than its joints. */
    pitEdge: psxMaterial({ map: t.concrete, tile: 2.4, color: '#c4c0b6', wet: true }),
  };
}

export type DowntownMaterials = ReturnType<typeof createDowntownMaterials>;
