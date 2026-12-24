import type { Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from './pixel-buffer';

/** A clump of leaves with see-through gaps around it. */
export function foliage(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 64);
  for (let clump = 0; clump < 90; clump++) {
    const angle = rng() * Math.PI * 2;
    // The square root spreads the clumps evenly, instead of crowding them in the middle.
    const distance = Math.sqrt(rng());
    const x = Math.floor(32 + Math.cos(angle) * distance * 24);
    const y = Math.floor(36 + Math.sin(angle) * distance * 24);
    const light = rng() * 18;
    const radius = Math.floor(2 + rng() * 5);
    buffer.circle(x, y, radius, [30 + light, 46 + light, 30 + light * 0.6]);
  }
  for (let shadow = 0; shadow < 160; shadow++) {
    const x = randomInt(rng, 64);
    const y = randomInt(rng, 64);
    if (buffer.alphaAt(x, y) > 0) buffer.px(x, y, [24, 36, 24]);
  }
  return buffer;
}

export function bark(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  for (let x = 0; x < 16; x++) {
    const grain = (rng() - 0.5) * 20;
    for (let y = 0; y < 16; y++) {
      buffer.px(x, y, [64 + grain + (rng() - 0.5) * 8, 54 + grain, 44 + grain * 0.8]);
    }
  }
  return buffer;
}

export function wood(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  for (let x = 0; x < 16; x++) {
    const grain = (rng() - 0.5) * 18;
    buffer.rect(x, 0, 1, 16, [80 + grain, 66 + grain, 52 + grain]);
  }
  return buffer;
}

export function chainLink(): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const isWire = (x + y) % 8 === 0 || (x - y) % 8 === 0;
      buffer.px(x, y, [128, 130, 128], isWire ? 255 : 0);
    }
  }
  return buffer;
}

/** Drops and trails on window glass. The gaps are fully see-through. */
export function glassDrops(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(128, 128);
  for (let drop = 0; drop < 260; drop++) {
    const x = randomInt(rng, 128);
    const y = randomInt(rng, 128);
    const radius = rng() < 0.7 ? 0 : 1;
    buffer.circle(x, y, radius, [235, 240, 245], 200);
  }
  for (let trail = 0; trail < 26; trail++) {
    const x = randomInt(rng, 128);
    const y = randomInt(rng, 128);
    const length = Math.floor(6 + rng() * 14);
    for (let i = 0; i < length; i++) buffer.px(x, y - i, [220, 226, 232], 120);
  }
  return buffer;
}

/**
 * A pine for the forest's crossed cards. The left half is the tree from the side: a bare trunk
 * under tiers of drooping branches that narrow to a point. The square at the bottom right is
 * the same tree from straight above, for its flat top card. Needles follow DESIGN §4.3.
 */
export function pine(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(128, 128);
  // DESIGN §4.3: pine needles `#1e2a20`. The trunk is the street trees' bark colour.
  const needles: Rgb = [30, 42, 32];
  const jitter = (amount: number) => (rng() - 0.5) * amount;

  for (let y = 0; y < 40; y++) {
    for (let x = 30; x < 34; x++) buffer.px(x, y, shade([64, 54, 44], jitter(10) - (x === 30 ? 8 : 0)));
  }
  // From the lowest tier up, so each tier hangs over the top of the one below.
  const tiers = 8;
  for (let tier = 0; tier < tiers; tier++) {
    const bottom = 16 + tier * 13;
    const height = 22 - tier;
    const half = 30 - tier * 3.4;
    for (let row = 0; row < height; row++) {
      const up = row / height;
      const reach = half * (1 - up) ** 1.2 + jitter(3);
      for (let dx = -Math.floor(reach); dx <= Math.floor(reach); dx++) {
        // Lighter towards a tier's top, darker on its underside and towards its tips.
        const edge = Math.abs(dx) / Math.max(reach, 1);
        const light = 16 * up - 5 * edge - (row < 2 ? 4 : 0) + jitter(8);
        buffer.px(32 + dx, bottom + row, shade(needles, Math.max(-2, light)));
      }
    }
  }
  for (let y = 120; y < 127; y++) buffer.px(32 + (y % 2), y, shade(needles, 8 + jitter(6)));

  // From above: a ragged round crown, its tiers showing as rings round the tip.
  for (let y = 0; y < 64; y++) {
    for (let x = 64; x < 128; x++) {
      const dx = x - 95.5;
      const dy = y - 31.5;
      const distance = Math.hypot(dx, dy);
      const rim = 27 + 3 * Math.sin(Math.atan2(dy, dx) * 9 + 1) + jitter(3);
      if (distance > rim) continue;
      const ring = distance % 7 < 2 ? -2 : 6;
      buffer.px(x, y, shade(needles, Math.max(-2, ring + 10 * (1 - distance / 28) + jitter(8))));
    }
  }
  return buffer;
}
