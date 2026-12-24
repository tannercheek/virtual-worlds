import { psxMaterial } from '../../engine/psx-material';
import { wireMaterial } from '../../engine/special-materials';
import { toTexture } from '../textures';
import { drawApartmentTexture, type ApartmentTextureName } from './apartments-textures';

/**
 * What step 4.4's apartment blocks are made of, beyond the town's own materials. Kept few: the
 * blocks merge as one piece, so every material here is one more draw call from any view of them.
 */
export function createApartmentMaterials() {
  const texture = (name: ApartmentTextureName) => toTexture(drawApartmentTexture(name));
  const tex = { panelConcrete: texture('panelConcrete'), garageDoors: texture('garageDoors') };
  return {
    /** Two panels across and two up per repeat: 6 m × 5.6 m. */
    panel: psxMaterial({ map: tex.panelConcrete, tile: [6, 5.6] }),
    /** Four doors in one texture: each garage shows its own quarter. */
    garageDoors: psxMaterial({ map: tex.garageDoors }),
    /** Every lit entrance bulb: they're all steady, so they share one glow. */
    entranceLens: psxMaterial({ color: '#202020' }),
    clotheslines: wireMaterial('#262624'),
  };
}

/** Inside the 4th-floor apartment. Its own, since the room is a piece of its own (D49). */
export function createApartmentRoomMaterials() {
  const texture = (name: ApartmentTextureName) => toTexture(drawApartmentTexture(name));
  return {
    wallpaper: psxMaterial({ map: texture('apartmentWallpaper'), tile: 0.9, interior: true }),
    parquet: psxMaterial({ map: texture('parquet'), tile: 0.8, interior: true }),
    plaster: psxMaterial({ color: '#96928a', interior: true }),
  };
}

export type ApartmentRoomMaterials = ReturnType<typeof createApartmentRoomMaterials>;

export type ApartmentMaterials = ReturnType<typeof createApartmentMaterials>;
