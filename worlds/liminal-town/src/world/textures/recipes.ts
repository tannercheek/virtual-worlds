import { mulberry32, type Rng } from '../../engine/clock';
import {
  brick,
  corrugated,
  laundromat,
  shingles,
  siding,
  stucco,
  windowPane,
} from './buildings';
import { asphalt, concrete, grass, plain } from './ground';
import { ceilingTiles, checkerFloor, dinerWall, formica } from './interior';
import { bark, chainLink, foliage, glassDrops, pine, wood } from './outdoors';
import type { PixelBuffer } from './pixel-buffer';
import { waterRipples } from './water';
import { clockFace, closedSign, dinerSign, laundryNeon, leaseSign, menuBoard } from './signs';

interface Recipe {
  seed: number;
  draw: (rng: Rng) => PixelBuffer;
}

/**
 * The prototype drew all its textures from one random sequence. Each seed here is the point
 * that sequence had reached, so the pixels match but changing one texture can't change the
 * others. New textures can use any seed.
 */
export const PIXEL_RECIPES = {
  asphalt: { seed: 0xd2b7a489, draw: asphalt },
  concrete: { seed: 0xe95dce0f, draw: concrete },
  redBrick: { seed: 0xa610b057, draw: brick([108, 56, 44], [88, 82, 76]) },
  brownBrick: { seed: 0x7dc3ea27, draw: brick([80, 62, 52], [70, 66, 62]) },
  warmStucco: { seed: 0x557723f7, draw: stucco([146, 138, 120], 10) },
  // This and `beigeSiding` follow the prototype's colours, not DESIGN's (SPEC D14).
  greenStucco: { seed: 0x80fa0cae, draw: stucco([118, 128, 116], 10) },
  dinerStucco: { seed: 0xd5f5abc8, draw: stucco([168, 166, 156], 6) },
  blueSiding: { seed: 0x2ec0f52f, draw: siding([104, 120, 130]) },
  beigeSiding: { seed: 0xe660452f, draw: siding([150, 146, 128]) },
  gravel: { seed: 0x9dff952f, draw: plain(32, [62, 62, 60], 22) },
  shingles: { seed: 0x4be7692f, draw: shingles },
  grass: { seed: 0x0386b92f, draw: grass },
  dirt: { seed: 0x65353f2b, draw: plain(32, [70, 62, 50], 18) },
  foliage: { seed: 0x131d132b, draw: foliage },
  bark: { seed: 0x0e9905f3, draw: bark },
  wood: { seed: 0x0cca9a43, draw: wood },
  metal: { seed: 0xdf823993, draw: plain(16, [100, 104, 108], 8) },
  corrugated: { seed: 0x0afc2e93, draw: corrugated },
  windowPane: { seed: 0, draw: windowPane },
  chainLink: { seed: 0, draw: chainLink },
  laundromat: { seed: 0xb8e40293, draw: laundromat },
  checkerFloor: { seed: 0x5f227f43, draw: checkerFloor },
  dinerWall: { seed: 0x8a9c7443, draw: dinerWall },
  ceilingTiles: { seed: 0x423bc443, draw: ceilingTiles },
  vinyl: { seed: 0x0db9b4d3, draw: plain(16, [128, 32, 34], 12) },
  formica: { seed: 0x3933a9d3, draw: formica },
  whitePaint: { seed: 0x7378ad1b, draw: plain(16, [220, 218, 210], 14) },
  yellowPaint: { seed: 0x9ef2a21b, draw: plain(16, [200, 170, 60], 18) },
  glassDrops: { seed: 0xca6c971b, draw: glassDrops },
  // Textures the prototype didn't have.
  pine: { seed: 0x5150, draw: pine },
  waterRipples: { seed: 0x3a7e, draw: waterRipples },
} satisfies Record<string, Recipe>;

/** These need a web page to draw in, so they're tested in the browser. */
export const SIGN_RECIPES = {
  laundryNeon,
  dinerSign,
  closedSign,
  leaseSign,
  menuBoard,
  clockFace,
} satisfies Record<string, () => PixelBuffer>;

export type PixelTextureName = keyof typeof PIXEL_RECIPES;
export type SignTextureName = keyof typeof SIGN_RECIPES;
export type TextureName = PixelTextureName | SignTextureName;

export const PIXEL_TEXTURES = Object.keys(PIXEL_RECIPES) as PixelTextureName[];
export const SIGN_TEXTURES = Object.keys(SIGN_RECIPES) as SignTextureName[];

export function drawPixels(name: PixelTextureName): PixelBuffer {
  const { seed, draw }: Recipe = PIXEL_RECIPES[name];
  return draw(mulberry32(seed));
}

export function drawSign(name: SignTextureName): PixelBuffer {
  return SIGN_RECIPES[name]();
}
