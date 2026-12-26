import { DoubleSide, type Texture } from 'three';
import { psxMaterial, withRoomFog } from '../../engine/psx-material';
import { glowing, type TownMaterials } from '../materials';
import { toTexture, type TextureSet } from '../textures';
import { labelTexture } from '../textures/labels';
import { STORE_TEXTURES, drawStoreTexture, type StoreTextureName } from './gas-store-textures';

/**
 * What the inside of the gas station's store is made of (step 7.8). All of it takes its share of
 * the fog from `fog`, the town's own room materials included, so the whole room fades together
 * when it's seen from across the lot. Anything indoors must come from here, not the town's set.
 */
export function createStoreMaterials(t: TextureSet, town: TownMaterials, fog: { value: number }) {
  const tex = Object.fromEntries(STORE_TEXTURES.map((name) => [name, toTexture(drawStoreTexture(name))])) as Record<
    StoreTextureName,
    Texture
  >;
  const room = (options: Parameters<typeof psxMaterial>[0]) => withRoomFog(psxMaterial({ ...options, interior: true }), fog);
  return {
    ceilingTiles: withRoomFog(town.ceilingTiles, fog),
    formica: withRoomFog(town.formica, fog),
    chrome: withRoomFog(town.chrome, fog),
    vinyl: withRoomFog(town.vinyl, fog),
    interiorDark: withRoomFog(town.interiorDark, fog),
    interiorTrim: withRoomFog(town.interiorTrim, fog),
    clockFace: withRoomFog(town.clockFace, fog),
    /** Ceiling tubes: one for each row, as a glow can't be shared. */
    frontTubes: withRoomFog(glowing.ceilingTube(), fog),
    backTubes: withRoomFog(glowing.ceilingTube(), fog),
    floor: room({ map: tex.storeFloor, tile: 1.2 }),
    wall: room({ map: tex.storeWall, tile: [2, 2.85] }),
    /** Every packet, can and box, whichever design: one material, so they're drawn together. */
    cartons: room({ map: tex.cartons }),
    /** Shelves, the coolers' frames: enamelled like the laundromat's machines. */
    enamel: room({ color: '#a8a8a0' }),
    /** Lit from inside: only the glow shows, set each frame. */
    coolerLit: room({ map: tex.coolerDoor, color: '#000000' }),
    /** The one whose tube has gone: the same shelves, lit only by the room. */
    coolerDead: room({ map: tex.coolerDoor, color: '#5a5e5c' }),
    securityScreen: room({ map: tex.securityScreen, color: '#000000' }),
    counterWood: room({ map: t.wood, tile: 1 }),
    /** Paper cups, a till roll, a folded paper: the laundromat's towels. */
    paper: room({ color: '#b0a890' }),
    /** Baskets, in the oldest car's faded red. */
    basket: room({ color: '#7a3438' }),
    /** The wet-floor sign and the mop bucket, in the pumps' yellow. */
    yellow: room({ map: t.yellowPaint, tile: 1, color: '#cfc6a0' }),
    /** Reads right from the lot, so it's backwards from in here (DESIGN §12). */
    iceSign: room({
      map: labelTexture('ICE', { width: 32, height: 16, paint: '#b0ada4', ink: '#2c4a78', size: 11 }),
      side: DoubleSide,
      twoSided: true,
    }),
  };
}

export type StoreMaterials = ReturnType<typeof createStoreMaterials>;
