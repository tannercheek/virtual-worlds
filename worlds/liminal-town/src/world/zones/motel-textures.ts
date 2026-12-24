import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';
import { DIGITS } from './gas-station-textures';

/**
 * Textures only the motel uses (step 4.3), drawn pixel by pixel like the town's own (DESIGN
 * §7): its doors, the curtained windows, the office seen through its glass, the room's carpet
 * and wallpaper, and the brass number plates. Colours come from DESIGN §4.3's palette.
 */

/** How many rooms have a number on their door. */
export const ROOM_COUNT = 12;

/**
 * A motel door in faded blue paint (#3e4a56, a DESIGN §4.3 car paint): two raised panels, a
 * spy-hole, a lock plate and handle on the right, a scuffed kick plate and grime rising from
 * the walkway. 32 × 64 px for a 1.0 × 2.1 m door.
 */
function door(rng: Rng): PixelBuffer {
  const paint: Rgb = [62, 74, 86];
  const buffer = new PixelBuffer(32, 64);
  buffer.fill(paint, 6, rng);
  // Raised panels, catching a little light on their top edge.
  for (const [y, h] of [[8, 22], [34, 24]] as const) {
    buffer.rect(5, y, 22, h, shade(paint, 5), 4, rng);
    buffer.rect(5, y + h - 1, 22, 1, shade(paint, 12));
    buffer.rect(5, y, 22, 1, shade(paint, -10));
  }
  // The frame, a darker edge all round.
  buffer.rect(0, 0, 1, 64, [44, 50, 58]);
  buffer.rect(31, 0, 1, 64, [44, 50, 58]);
  buffer.rect(0, 63, 32, 1, [44, 50, 58]);
  // Kick plate, lock plate, handle and spy-hole.
  buffer.rect(2, 1, 28, 5, [96, 98, 100], 8, rng);
  buffer.rect(25, 28, 3, 7, [120, 116, 100]);
  buffer.rect(24, 31, 5, 1, [150, 140, 110]);
  buffer.px(16, 50, [40, 40, 42]);
  // Grime and scuffs up from the bottom.
  for (let x = 1; x < 31; x++) {
    const height = 2 + randomInt(rng, 6);
    for (let y = 6; y < 6 + height; y++) {
      if (rng() < 0.45) buffer.px(x, y, shade(paint, -12 - randomInt(rng, 8)));
    }
  }
  return buffer;
}

/**
 * Closed curtains behind a window, in the town's warm stucco beige (#928a78): soft vertical
 * folds, the aluminium frame round the edge and a dark gap where the two halves meet. The
 * unlit rooms use it as it is; the lit ones make it glow. 32 × 32 px for a 2.0 × 1.2 m window.
 */
function curtainWindow(rng: Rng): PixelBuffer {
  const cloth: Rgb = [146, 138, 120];
  const buffer = new PixelBuffer(32, 32);
  for (let x = 0; x < 32; x++) {
    const fold = Math.round(14 * Math.sin((x / 32) * Math.PI * 10));
    buffer.rect(x, 0, 1, 32, shade(cloth, fold), 6, rng);
  }
  // Where the halves meet, they don't quite.
  buffer.rect(15, 2, 2, 28, [72, 68, 60]);
  // A hem and a valance.
  buffer.rect(0, 2, 32, 1, shade(cloth, -20));
  buffer.rect(0, 26, 32, 4, shade(cloth, -8), 4, rng);
  // The frame.
  const frame: Rgb = [96, 98, 100];
  buffer.rect(0, 0, 32, 2, frame);
  buffer.rect(0, 30, 32, 2, frame);
  buffer.rect(0, 0, 1, 32, frame);
  buffer.rect(31, 0, 1, 32, frame);
  return buffer;
}

/**
 * The office through its window, lit by its tube: a pale back wall, the desk with its bell,
 * a board of room keys on hooks, a rack of leaflets (squiggles only, DESIGN §9), a chair and
 * a pot plant. 64 × 32 px for a 3.0 × 1.6 m window. Its black-based material keeps only the glow.
 */
function officeWindow(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 32);
  buffer.fill([176, 180, 166], 6, rng);
  buffer.rect(0, 28, 64, 4, [120, 126, 116]);
  buffer.rect(0, 0, 64, 6, [106, 96, 84], 6, rng);
  // The key board: a dark panel with two rows of keys on hooks.
  buffer.rect(6, 15, 18, 9, [92, 74, 58]);
  for (let row = 0; row < 2; row++) {
    for (let x = 7; x < 23; x += 2) {
      if (rng() < 0.8) buffer.rect(x, 17 + row * 4, 1, 2, [186, 170, 120]);
    }
  }
  // A rack of leaflets, each a pale block with a squiggle.
  buffer.rect(30, 8, 9, 15, [96, 90, 82]);
  for (let y = 9; y < 22; y += 4) {
    for (const x of [31, 35]) {
      buffer.rect(x, y, 3, 3, shade([160, 150, 130], randomInt(rng, 20) - 10));
      buffer.px(x + 1, y + 1, [110, 60, 50]);
    }
  }
  // The desk across the front, with its bell, and a chair behind it.
  buffer.rect(0, 6, 46, 6, [124, 92, 62]);
  buffer.rect(0, 11, 46, 1, [160, 130, 96]);
  buffer.rect(14, 12, 2, 1, [180, 170, 130]);
  buffer.rect(20, 12, 5, 4, [60, 60, 64]);
  // A pot plant in the corner.
  buffer.rect(52, 6, 5, 4, [120, 80, 60]);
  for (let i = 0; i < 18; i++) buffer.px(50 + randomInt(rng, 9), 10 + randomInt(rng, 8), [66, 96, 62]);
  buffer.rect(0, 0, 64, 1, [44, 46, 44]);
  buffer.rect(0, 31, 64, 1, [44, 46, 44]);
  return buffer;
}

/**
 * Motel carpet: dark red-brown with a small repeating diamond in brown brick, worn paler where
 * people walk. Red and brown brick from DESIGN §4.3. 32 × 32 px over 1 m.
 */
function carpet(rng: Rng): PixelBuffer {
  const base: Rgb = [92, 50, 42];
  const buffer = new PixelBuffer(32, 32);
  buffer.fill(base, 10, rng);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = Math.abs((x % 8) - 4);
      const dy = Math.abs((y % 8) - 4);
      if (dx + dy === 3) buffer.px(x, y, [80, 62, 52]);
      if (dx + dy === 0) buffer.px(x, y, [118, 96, 72]);
    }
  }
  buffer.specks(30, [70, 40, 34], rng);
  return buffer;
}

/**
 * The room's wallpaper: warm stucco beige (#928a78) in faint vertical stripes, a little
 * stained. 32 × 32 px over 1.2 m.
 */
function wallpaper(rng: Rng): PixelBuffer {
  const base: Rgb = [146, 138, 120];
  const buffer = new PixelBuffer(32, 32);
  for (let x = 0; x < 32; x++) {
    const stripe = x % 8 < 2 ? -9 : x % 8 === 4 ? 4 : 0;
    buffer.rect(x, 0, 1, 32, shade(base, stripe), 5, rng);
  }
  for (let i = 0; i < 3; i++) {
    const x = randomInt(rng, 32);
    for (let y = 0; y < 6 + randomInt(rng, 8); y++) buffer.px(x, 31 - y, shade(base, -14));
  }
  return buffer;
}

/** Each room's number in dark digits on a brass plate, one above another: a sheet of twelve. */
export const PLATE = { width: 16, height: 8 } as const;

function numberPlates(): PixelBuffer {
  const buffer = new PixelBuffer(PLATE.width, PLATE.height * ROOM_COUNT);
  for (let i = 0; i < ROOM_COUNT; i++) {
    // Slot i counts down from the top, so it matches `labelSheet`'s slots.
    const bottom = (ROOM_COUNT - 1 - i) * PLATE.height;
    buffer.rect(0, bottom, PLATE.width, PLATE.height, [150, 132, 92]);
    buffer.rect(0, bottom, PLATE.width, 1, [110, 96, 66]);
    const text = String(i + 1);
    const width = text.length * 4 - 1;
    let x = Math.floor((PLATE.width - width) / 2);
    for (const character of text) {
      const rows = DIGITS[character] ?? [];
      rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) if (row[c] === '#') buffer.px(x + c, bottom + 6 - r, [52, 42, 32]);
      });
      x += 4;
    }
  }
  return buffer;
}

const RECIPES = {
  motelDoor: { seed: 0x4301, draw: door },
  curtainWindow: { seed: 0x4302, draw: curtainWindow },
  officeWindow: { seed: 0x4303, draw: officeWindow },
  carpet: { seed: 0x4304, draw: carpet },
  wallpaper: { seed: 0x4305, draw: wallpaper },
  numberPlates: { seed: 0, draw: numberPlates },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type MotelTextureName = keyof typeof RECIPES;
export const MOTEL_TEXTURES = Object.keys(RECIPES) as MotelTextureName[];

export function drawMotelTexture(name: MotelTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
