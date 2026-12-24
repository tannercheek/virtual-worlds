import type { Texture } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { toTexture } from '../textures';
import { labelTexture } from '../textures/labels';
import { GAS_TEXTURES, drawGasTexture, type GasTextureName } from './gas-station-textures';

/**
 * What step 4.2's gas station is made of, beyond the town's own materials. Lit faces get a
 * black base, so only their glow shows, and each is made fresh: a glow can't be shared.
 */
export function createGasMaterials() {
  const tex = Object.fromEntries(GAS_TEXTURES.map((name) => [name, toTexture(drawGasTexture(name))])) as Record<
    GasTextureName,
    Texture
  >;
  return {
    /** The store seen through its window, lit by its tubes. */
    storeWindow: psxMaterial({ map: tex.storeWindow, color: '#000000' }),
    /** The pole sign's two faces, lit from inside: numbers only. */
    priceSign: psxMaterial({ map: tex.priceSign, color: '#000000' }),
    /** The lit strip along the canopy's edge, so the island shows through fog from far off. */
    canopyBand: psxMaterial({ color: '#202020' }),
    /** The word over the window (DESIGN §9 allows GAS). */
    gasBoard: psxMaterial({
      map: labelTexture('GAS', { width: 64, height: 16, paint: '#8a2a24', ink: '#c8c4b8', size: 12 }),
    }),
  };
}

export type GasMaterials = ReturnType<typeof createGasMaterials>;
