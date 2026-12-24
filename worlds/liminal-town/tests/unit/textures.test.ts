import { createHash } from 'node:crypto';
import { DataTexture } from 'three';
import { describe, expect, test } from 'vitest';
import { mulberry32 } from '../../src/engine/clock';
import { PixelBuffer, randomInt } from '../../src/world/textures/pixel-buffer';
import {
  PIXEL_TEXTURES,
  SIGN_TEXTURES,
  drawPixels,
  type PixelTextureName,
} from '../../src/world/textures/recipes';
import { PIXEL_NAMES, PROTOTYPE_TEXTURES, SIGN_NAMES } from '../prototype';

function hash(name: PixelTextureName): string {
  const { width, height, data } = drawPixels(name);
  return createHash('sha256').update(`${width}x${height}`).update(data).digest('hex').slice(0, 12);
}

describe('PixelBuffer', () => {
  const pixel = (buffer: PixelBuffer, i: number) => [...buffer.data.slice(i * 4, i * 4 + 4)];

  test('starts transparent, with row 0 first', () => {
    const buffer = new PixelBuffer(2, 2);
    buffer.px(1, 0, [10, 20, 30]);
    expect(pixel(buffer, 0)).toEqual([0, 0, 0, 0]);
    expect(pixel(buffer, 1)).toEqual([10, 20, 30, 255]);
  });

  test('wraps anything drawn past an edge', () => {
    const buffer = new PixelBuffer(4, 4);
    buffer.px(-1, -1, [1, 2, 3]);
    buffer.px(4, 8, [4, 5, 6], 128);
    expect(pixel(buffer, 15)).toEqual([1, 2, 3, 255]);
    expect(pixel(buffer, 0)).toEqual([4, 5, 6, 128]);
    expect(buffer.alphaAt(4, 4)).toBe(128);
  });

  test('keeps colours from 0 to 255, rounding down', () => {
    const buffer = new PixelBuffer(1, 1);
    buffer.px(0, 0, [-5, 300, 99.9]);
    expect(pixel(buffer, 0)).toEqual([0, 255, 99, 255]);
  });

  test('a rectangle with no noise is one flat colour', () => {
    const buffer = new PixelBuffer(4, 4);
    buffer.rect(0, 0, 4, 4, [10, 20, 30]);
    expect(new Set(new Uint32Array(buffer.data.buffer)).size).toBe(1);
  });

  test('random whole numbers cover the range and never reach the size', () => {
    const rng = mulberry32(3);
    const values = new Set(Array.from({ length: 500 }, () => randomInt(rng, 5)));
    expect([...values].sort()).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('recipes', () => {
  // If a texture is changed on purpose, update its line with `npx vitest run -u`.
  test('every texture has the same pixels on every run', () => {
    const hashes = Object.fromEntries(PIXEL_TEXTURES.map((name) => [name, hash(name)]));
    expect(hashes).toMatchSnapshot();
  });

  test('the drawing order makes no difference', () => {
    const forwards = PIXEL_TEXTURES.map((name) => [name, hash(name)]);
    const backwards = [...PIXEL_TEXTURES].reverse().map((name) => [name, hash(name)]);
    expect(Object.fromEntries(backwards)).toEqual(Object.fromEntries(forwards));
  });

  test.each(PIXEL_TEXTURES)('%s is an allowed size', (name) => {
    const { width, height } = drawPixels(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
  });
});

describe('matches the prototype', () => {
  // Node has no canvas, so signs come out blank here. They're compared in the browser tests.
  const context = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'getImageData'
          ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8Array(w * h * 4) })
          : () => undefined,
      set: () => true,
    },
  );
  const fakeDocument = { createElement: () => ({ getContext: () => context }) };
  const prototype = new Function('THREE', 'document', `${PROTOTYPE_TEXTURES}\nreturn TX;`)(
    { DataTexture },
    fakeDocument,
  ) as Record<string, DataTexture>;

  test('every texture has been brought over', () => {
    // `white` is a blank that the prototype's materials use when they have no texture. Ours is
    // built into psx-material.ts.
    const names = Object.keys(prototype).filter((name) => name !== 'white');
    const ported = [...Object.keys(PIXEL_NAMES), ...Object.keys(SIGN_NAMES)];
    expect(ported.sort()).toEqual(names.sort());

    // Every one of the prototype's is here. Later steps add their own (the forest's pine, the water's ripples).
    expect(PIXEL_TEXTURES).toEqual(expect.arrayContaining(Object.values(PIXEL_NAMES)));
    expect(PIXEL_TEXTURES.filter((name) => !Object.values<string>(PIXEL_NAMES).includes(name))).toEqual(['pine', 'waterRipples']);
    expect(Object.values(SIGN_NAMES).sort()).toEqual([...SIGN_TEXTURES].sort());
  });

  test.each(Object.entries(PIXEL_NAMES))('%s → %s has identical pixels', (theirs, ours) => {
    const expected = prototype[theirs]?.image;
    const { width, height, data } = drawPixels(ours);
    expect([width, height]).toEqual([expected?.width, expected?.height]);
    expect(Buffer.from(data).equals(expected?.data as Uint8Array)).toBe(true);
  });
});
