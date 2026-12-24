import { DoubleSide, type ShaderMaterial } from 'three';
import { psxMaterial } from '../engine/psx-material';
import type { TextureSet } from './textures';

/** Every material the town is built from. The prototype's `MAT` and `DYN`. */
export function createMaterials(t: TextureSet) {
  return {
    asphalt: psxMaterial({ map: t.asphalt, tile: 3, wet: true }),
    concrete: psxMaterial({ map: t.concrete, tile: 1.5, wet: true }),
    parkingLot: psxMaterial({ map: t.asphalt, tile: 3, wet: true, color: '#d8d8d8' }),
    redBrick: psxMaterial({ map: t.redBrick, tile: 2 }),
    brownBrick: psxMaterial({ map: t.brownBrick, tile: 2 }),
    warmStucco: psxMaterial({ map: t.warmStucco, tile: 2.5 }),
    greenStucco: psxMaterial({ map: t.greenStucco, tile: 2.5 }),
    dinerStucco: psxMaterial({ map: t.dinerStucco, tile: 2.5 }),
    blueSiding: psxMaterial({ map: t.blueSiding, tile: 2.4 }),
    beigeSiding: psxMaterial({ map: t.beigeSiding, tile: 2.4 }),
    gravel: psxMaterial({ map: t.gravel, tile: 2 }),
    shingles: psxMaterial({ map: t.shingles, tile: 2 }),
    grass: psxMaterial({ map: t.grass, tile: 1.5 }),
    /** The land beyond the town, a duller grass. */
    countryside: psxMaterial({ map: t.grass, tile: 3, color: '#9a9a8a' }),
    foliage: psxMaterial({
      map: t.foliage,
      alphaTest: 0.5,
      sway: 1,
      twoSided: true,
      side: DoubleSide,
    }),
    bark: psxMaterial({ map: t.bark, tile: 1 }),
    wood: psxMaterial({ map: t.wood, tile: 1 }),
    metal: psxMaterial({ map: t.metal, tile: 1 }),
    darkMetal: psxMaterial({ map: t.metal, tile: 1, color: '#4a4c50' }),
    corrugated: psxMaterial({ map: t.corrugated, tile: 2 }),
    shutter: psxMaterial({ map: t.corrugated, tile: [1.2, 0.8], color: '#9a9890' }),
    windows: psxMaterial({ map: t.windowPane, windows: true }),
    chainLink: psxMaterial({
      map: t.chainLink,
      alphaTest: 0.5,
      tile: 1.2,
      side: DoubleSide,
      twoSided: true,
    }),
    yellowPaint: psxMaterial({ map: t.yellowPaint, tile: 1, wet: true, color: '#cfc6a0' }),
    whitePaint: psxMaterial({ map: t.whitePaint, tile: 1, wet: true, color: '#b8b6ae' }),
    trim: psxMaterial({ map: t.concrete, tile: 1, color: '#6a6862' }),
    doorway: psxMaterial({ color: '#1c1c1e' }),
    leaseSign: psxMaterial({ map: t.leaseSign }),
    carPaint: psxMaterial({ map: t.metal, color: '#7a3438', wet: true }),
    carGlass: psxMaterial({ color: '#202630' }),
    tire: psxMaterial({ color: '#1a1a1a' }),
    paintedRed: psxMaterial({ map: t.metal, color: '#8a2a24' }),
    paintedBlue: psxMaterial({ map: t.metal, color: '#2c4a78' }),
    paintedGreen: psxMaterial({ map: t.metal, color: '#3c5a48' }),
    dinerSign: psxMaterial({ map: t.dinerSign }),

    // Inside the diner.
    checkerFloor: psxMaterial({ map: t.checkerFloor, tile: 0.6, interior: true }),
    dinerWall: psxMaterial({ map: t.dinerWall, tile: [3, 3.15], interior: true }),
    ceilingTiles: psxMaterial({ map: t.ceilingTiles, tile: 1.2, interior: true }),
    vinyl: psxMaterial({ map: t.vinyl, tile: 0.5, interior: true }),
    formica: psxMaterial({ map: t.formica, tile: 0.5, interior: true }),
    chrome: psxMaterial({ map: t.metal, color: '#c0c4c8', interior: true }),
    interiorDark: psxMaterial({ color: '#3a3836', interior: true }),
    menuBoard: psxMaterial({ map: t.menuBoard, interior: true, emissive: '#202020' }),
    clockFace: psxMaterial({ map: t.clockFace, interior: true }),
    closedSign: psxMaterial({
      map: t.closedSign,
      interior: true,
      side: DoubleSide,
      twoSided: true,
    }),
    interiorTrim: psxMaterial({ map: t.metal, color: '#8a8c8e', interior: true }),

    // The wider town (step 2.2). Last, so the materials above keep the order they're drawn in.
    /** Forest pines, many to a mesh, each bending in the wind from its own foot. */
    pine: psxMaterial({
      map: t.pine,
      alphaTest: 0.5,
      sway: 0.35,
      swayBase: true,
      twoSided: true,
      side: DoubleSide,
    }),
    /** The grey pad that marks an area not built yet. */
    placeholder: psxMaterial({ map: t.concrete, tile: 4 }),
  };
}

export type TownMaterials = ReturnType<typeof createMaterials>;

/**
 * Surfaces that glow, set every frame from their light. Each call makes new ones: a glowing
 * material can't be shared, or every surface using it would glow together.
 */
export const glowing = {
  /** Lit from inside: the black base means only the glow shows. */
  laundromat: (t: TextureSet): ShaderMaterial => psxMaterial({ map: t.laundromat, color: '#000000' }),
  laundryNeon: (t: TextureSet): ShaderMaterial =>
    psxMaterial({ map: t.laundryNeon, color: '#000000' }),
  ceilingTube: (): ShaderMaterial => psxMaterial({ color: '#202020', interior: true }),
  amberLens: (): ShaderMaterial => psxMaterial({ color: '#3a3010' }),
  redLens: (): ShaderMaterial => psxMaterial({ color: '#3a1010' }),
  porchLight: (): ShaderMaterial => psxMaterial({ color: '#202020' }),
  bareBulb: (): ShaderMaterial => psxMaterial({ color: '#202020' }),
  lampHead: (): ShaderMaterial => psxMaterial({ color: '#202022' }),
};
