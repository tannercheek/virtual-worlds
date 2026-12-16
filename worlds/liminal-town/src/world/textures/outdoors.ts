import type { Rng } from '../../engine/clock';
import { PixelBuffer, randomInt } from './pixel-buffer';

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
