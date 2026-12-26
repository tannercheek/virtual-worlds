import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the school's hallway uses (step 7.9), drawn pixel by pixel like the town's own
 * (DESIGN §7), in DESIGN §4.3's colours. No words anywhere: the board's sums are squiggles.
 */

/** Polished lino, in tiles that wore differently. One texture is 2.4 m, eight tiles across. */
function hallFloor(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 64);
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const base: Rgb = (row + column) % 2 === 0 ? [140, 141, 128] : [128, 131, 119];
      const colour = shade(rng() < 0.03 ? [114, 116, 106] : base, (rng() - 0.5) * 6);
      buffer.rect(column * 8, row * 8, 8, 8, colour, 6, rng);
    }
  }
  // Black marks from the soles of shoes.
  for (let i = 0; i < 5; i++) buffer.rect(randomInt(rng, 64), randomInt(rng, 64), 2 + randomInt(rng, 3), 1, [98, 98, 90]);
  buffer.specks(50, [116, 117, 107], rng);
  return buffer;
}

/**
 * Painted block: green-grey up to shoulder height, a dark line, then cream. 32 px covers 2 m
 * across, 64 px the corridor's 2.8 m.
 */
function hallWall(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 64);
  buffer.fill([164, 158, 140], 6, rng);
  buffer.rect(0, 0, 32, 32, [104, 114, 102], 6, rng);
  // The blocks' joints, only just showing through the paint.
  for (let course = 0; course < 14; course++) {
    const y = course * 5 + 3;
    const joint: Rgb = y < 32 ? [94, 104, 92] : [152, 146, 128];
    if (y < 64) buffer.rect(0, y, 32, 1, joint);
    for (const x of [0, 16]) buffer.rect(x + (course % 2) * 8, y, 1, Math.min(5, 64 - y), joint);
  }
  buffer.rect(0, 32, 32, 2, [62, 70, 62]);
  buffer.rect(0, 0, 32, 3, [52, 50, 46]);
  for (let i = 0; i < 18; i++) buffer.rect(randomInt(rng, 30), 4 + randomInt(rng, 12), 1 + randomInt(rng, 3), 1, [84, 92, 82]);
  // Damp come down from the ceiling.
  for (let i = 0; i < 4; i++) buffer.rect(randomInt(rng, 32), 58, 1, 6, [140, 132, 110]);
  return buffer;
}

const LOCKER_BLUE: Rgb = [84, 104, 116];

/** Four lockers in the siding's blue, 0.3 m each: slots top and bottom, a handle, and dents. */
function lockers(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 64);
  for (let i = 0; i < 4; i++) {
    const x = i * 8;
    const colour = shade(LOCKER_BLUE, [0, 6, -5, 3][i] ?? 0);
    buffer.rect(x, 0, 8, 64, colour, 6, rng);
    buffer.rect(x, 0, 1, 64, [40, 48, 54]);
    buffer.rect(x + 1, 0, 1, 64, shade(colour, 16));
    for (const y of [53, 55, 57, 6, 8]) buffer.rect(x + 3, y, 3, 1, [40, 48, 54]);
    buffer.rect(x + 6, 31, 1, 4, [150, 152, 150]);
    // A number plate with nothing on it.
    buffer.rect(x + 3, 48, 3, 2, [132, 130, 118]);
  }
  buffer.rect(0, 0, 32, 1, [40, 48, 54]);
  buffer.rect(0, 63, 32, 1, [40, 48, 54]);
  // Where something was stuck on and peeled off, and rust along the bottom.
  buffer.rect(19, 38, 3, 4, [118, 128, 130], 10, rng);
  for (let i = 0; i < 14; i++) buffer.px(randomInt(rng, 32), 1 + randomInt(rng, 5), [92, 72, 58]);
  return buffer;
}

/** A classroom's door: varnished wood, a narrow wired-glass pane, a kick plate. */
function classroomDoor(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 64);
  buffer.fill([104, 80, 58], 8, rng);
  for (let x = 0; x < 32; x += 5) buffer.rect(x, 0, 1, 64, [94, 72, 52]);
  buffer.rect(0, 0, 32, 1, [52, 44, 38]);
  buffer.rect(2, 1, 28, 7, [112, 114, 112], 8, rng);
  buffer.rect(18, 34, 9, 24, [70, 54, 42]);
  buffer.rect(19, 35, 7, 22, [38, 46, 50]);
  for (let y = 36; y < 57; y += 4) buffer.rect(19, y, 7, 1, [58, 66, 68]);
  buffer.rect(22, 35, 1, 22, [58, 66, 68]);
  buffer.rect(26, 27, 3, 2, [158, 158, 152]);
  return buffer;
}

/** The board: green-black, wiped with a dry cloth, some of the last lesson still showing. */
function blackboard(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 32);
  buffer.fill([44, 60, 50], 5, rng);
  for (let i = 0; i < 26; i++) {
    const [x, y] = [randomInt(rng, 54), 2 + randomInt(rng, 27)];
    buffer.rect(x, y, 5 + randomInt(rng, 9), 1 + randomInt(rng, 2), [58 + randomInt(rng, 10), 74, 64], 6, rng);
  }
  // Three lines of squiggles, the last one half gone.
  for (const [y, from, to] of [[25, 6, 30], [20, 6, 24], [15, 6, 15]] as const) {
    for (let x = from; x < to; x++) if (x % 6 !== 0) buffer.px(x, y + randomInt(rng, 3), [148, 152, 142]);
  }
  buffer.rect(0, 0, 64, 1, [98, 76, 56]);
  buffer.rect(0, 31, 64, 1, [98, 76, 56]);
  buffer.rect(0, 0, 1, 32, [98, 76, 56]);
  buffer.rect(63, 0, 1, 32, [98, 76, 56]);
  return buffer;
}

/** The trophy case: two shelves of dull cups and shields, with gaps where some have gone. */
function trophyCase(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 32);
  buffer.fill([56, 50, 46], 5, rng);
  const brass: Rgb = [150, 134, 92];
  const pewter: Rgb = [132, 136, 134];
  for (const y of [2, 17]) {
    for (let i = 0; i < 8; i++) {
      if (rng() < 0.22) continue;
      const x = 4 + i * 7;
      const colour = shade(rng() < 0.6 ? brass : pewter, (rng() - 0.5) * 16);
      const tall = 5 + randomInt(rng, 5);
      if (i % 3 === 2) {
        // A shield on a stand.
        buffer.rect(x, y, 5, tall, [84, 62, 46]);
        buffer.rect(x + 1, y + 2, 3, tall - 3, colour);
      } else {
        buffer.rect(x + 1, y, 3, 2, [70, 60, 52]);
        buffer.rect(x + 2, y + 2, 1, tall - 5 > 0 ? tall - 4 : 1, colour);
        buffer.rect(x, y + tall - 2, 5, 4, colour);
        buffer.rect(x + 1, y + tall - 2, 1, 3, shade(colour, 30));
      }
    }
    buffer.rect(0, y - 1, 64, 1, [96, 74, 54]);
  }
  buffer.rect(0, 31, 64, 1, [96, 74, 54]);
  for (const x of [0, 31, 63]) buffer.rect(x, 0, 1, 32, [96, 74, 54]);
  // One long reflection across the glass.
  for (let i = 0; i < 26; i++) buffer.px(38 + Math.floor(i / 2), 3 + i, [104, 110, 108]);
  return buffer;
}

/** A cork board: papers pinned at angles, a gap where one was taken down. Squiggles, no words. */
function pinBoard(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 32);
  buffer.fill([112, 88, 62], 14, rng);
  const papers: readonly Rgb[] = [[170, 166, 150], [150, 158, 160], [172, 158, 118], [160, 140, 134]];
  for (const [i, [x, y, w, h]] of ([[4, 14, 10, 13], [16, 17, 13, 9], [18, 4, 9, 11], [32, 12, 9, 14], [44, 16, 14, 10], [45, 4, 8, 10]] as const).entries()) {
    const colour = papers[i % papers.length] ?? [170, 166, 150];
    buffer.rect(x, y, w, h, colour, 6, rng);
    for (let line = y + 2; line < y + h - 3; line += 2) buffer.rect(x + 2, line, w - 4 - randomInt(rng, 3), 1, shade(colour, -52));
    buffer.px(x + Math.floor(w / 2), y + h - 1, [122, 52, 56]);
  }
  buffer.rect(0, 0, 64, 1, [84, 64, 48]);
  buffer.rect(0, 31, 64, 1, [84, 64, 48]);
  buffer.rect(0, 0, 1, 32, [84, 64, 48]);
  buffer.rect(63, 0, 1, 32, [84, 64, 48]);
  return buffer;
}

const RECIPES = {
  hallFloor: { seed: 0x7901, draw: hallFloor },
  hallWall: { seed: 0x7902, draw: hallWall },
  lockers: { seed: 0x7903, draw: lockers },
  classroomDoor: { seed: 0x7904, draw: classroomDoor },
  blackboard: { seed: 0x7905, draw: blackboard },
  trophyCase: { seed: 0x7906, draw: trophyCase },
  pinBoard: { seed: 0x7907, draw: pinBoard },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type HallTextureName = keyof typeof RECIPES;
export const HALL_TEXTURES = Object.keys(RECIPES) as HallTextureName[];

/** Seeded per name, so each is the same every launch. */
export function drawHallTexture(name: HallTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
