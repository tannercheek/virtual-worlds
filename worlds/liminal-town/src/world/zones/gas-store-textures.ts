import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the gas station's store uses (step 7.8): floor, walls, the goods on its
 * shelves, the coolers' doors and the security screen. Drawn pixel by pixel like the town's
 * own (DESIGN §7). No words and no labels that read: goods are bands of faded colour.
 */

/**
 * The goods' colours: those of the painted window this room replaced (step 4.2), faded, since a
 * whole shelf of them close up was the brightest thing in the town.
 */
const GOODS: readonly Rgb[] = [[134, 72, 62], [72, 90, 112], [158, 142, 96], [80, 106, 88], [158, 156, 144], [112, 58, 58]];
const goods = (i: number): Rgb => GOODS[i % GOODS.length] ?? [168, 168, 156];

/** Pale lino tiles, with the odd replacement that never quite matched. One texture is 1.2 m. */
function storeFloor(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 64);
  const tile = 16;
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      const odd = (row === 1 && column === 2) || (row === 3 && column === 0);
      const colour = shade(odd ? [128, 126, 114] : [158, 154, 140], (rng() - 0.5) * 8);
      buffer.rect(column * tile, row * tile, tile, tile, colour, 10, rng);
      buffer.rect(column * tile, row * tile, tile, 1, [112, 110, 100]);
      buffer.rect(column * tile, row * tile, 1, tile, [112, 110, 100]);
    }
  }
  buffer.specks(50, [104, 100, 92], rng);
  return buffer;
}

/**
 * Cream paint over a scuffed skirting, with a dull red band at the height of the canopy's
 * own (step 4.2). 32 px covers 2 m across, 64 px 2.85 m up.
 */
function storeWall(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 64);
  buffer.fill([170, 164, 144], 6, rng);
  buffer.rect(0, 0, 32, 3, [66, 62, 56]);
  for (let i = 0; i < 26; i++) buffer.px(randomInt(rng, 32), 3 + randomInt(rng, 12), [138, 132, 114]);
  buffer.rect(0, 51, 32, 5, [128, 48, 42], 6, rng);
  buffer.rect(0, 50, 32, 1, [120, 114, 98]);
  // Damp come down from the ceiling.
  for (let i = 0; i < 5; i++) buffer.rect(randomInt(rng, 32), 60, 1, 4, [146, 138, 116]);
  return buffer;
}

/** How many designs across and up the goods' texture. */
export const CARTONS_ACROSS = 4;

/** Sixteen packets, 8 px square: a plain colour, a paler panel and a stripe. No words. */
function cartons(rng: Rng): PixelBuffer {
  const size = 8;
  const buffer = new PixelBuffer(size * CARTONS_ACROSS, size * CARTONS_ACROSS);
  for (let i = 0; i < CARTONS_ACROSS ** 2; i++) {
    const [x, y] = [(i % CARTONS_ACROSS) * size, Math.floor(i / CARTONS_ACROSS) * size];
    const colour = goods(i);
    buffer.rect(x, y, size, size, colour, 10, rng);
    buffer.rect(x, y, size, 1, shade(colour, -26));
    const panel = goods(i * 2 + 3 + Math.floor(i / 5));
    if (i % 3 === 0) buffer.rect(x + 1, y + 2, 6, 3, shade(panel, 14));
    else if (i % 3 === 1) buffer.rect(x + 2, y + 2, 4, 5, shade(panel, 10));
    else buffer.rect(x, y + 5, size, 2, shade(panel, 6));
    buffer.px(x + 2 + randomInt(rng, 4), y + 3, [58, 56, 54]);
  }
  return buffer;
}

/**
 * A cooler's glass door, lit from inside: five shelves of bottles and cans, some sold out.
 * 32 × 64 px for a 0.87 × 2 m door.
 */
function coolerDoor(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 64);
  buffer.fill([150, 164, 160], 6, rng);
  // Brightest at the top, by the tube.
  buffer.rect(0, 50, 32, 14, [176, 190, 184], 6, rng);
  for (let shelf = 0; shelf < 5; shelf++) {
    const y = 4 + shelf * 12;
    const kind = goods(shelf * 2 + 1);
    const other = goods(shelf + 2);
    for (let column = 0; column < 7; column++) {
      if (rng() < 0.16) continue;
      const x = 3 + column * 4;
      const colour = shade(column < 4 ? kind : other, (rng() - 0.5) * 12);
      const height = shelf < 2 ? 8 : 6;
      buffer.rect(x, y, 3, height, colour);
      buffer.rect(x, y + 2, 3, 2, shade(colour, 34));
      // A bottle's neck on the lower shelves, a can's rim on the others.
      if (shelf < 2) buffer.rect(x + 1, y + height, 1, 2, colour);
    }
    buffer.rect(1, y - 1, 30, 1, [92, 100, 98]);
  }
  // The rubber round the glass.
  for (const x of [0, 31]) buffer.rect(x, 0, 1, 64, [46, 50, 50]);
  for (const y of [0, 63]) buffer.rect(0, y, 32, 1, [46, 50, 50]);
  return buffer;
}

/** The security screen over the counter: this room in grey, seen from its corner. Nobody in it. */
function securityScreen(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([92, 100, 104], 10, rng);
  // The floor, the back wall's coolers, and two rows of shelves running away from the camera.
  buffer.rect(0, 0, 32, 16, [120, 128, 130], 10, rng);
  buffer.rect(2, 17, 16, 8, [168, 178, 180], 8, rng);
  for (let x = 2; x < 18; x += 4) buffer.rect(x, 17, 1, 8, [80, 86, 90]);
  for (let step = 0; step < 12; step++) {
    buffer.rect(4 + Math.floor(step / 2), 3 + step, 6, 2, [58, 62, 66]);
    buffer.rect(17 + Math.floor(step / 4), 3 + step, 6, 2, [52, 56, 60]);
  }
  for (let y = 0; y < 32; y += 4) buffer.rect(0, y, 32, 1, [74, 80, 84]);
  return buffer;
}

const RECIPES = {
  storeFloor: { seed: 0x7801, draw: storeFloor },
  storeWall: { seed: 0x7802, draw: storeWall },
  cartons: { seed: 0x7803, draw: cartons },
  coolerDoor: { seed: 0x7804, draw: coolerDoor },
  securityScreen: { seed: 0x7805, draw: securityScreen },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type StoreTextureName = keyof typeof RECIPES;
export const STORE_TEXTURES = Object.keys(RECIPES) as StoreTextureName[];

export function drawStoreTexture(name: StoreTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
