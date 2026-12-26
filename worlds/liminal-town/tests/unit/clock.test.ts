import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  ANIM_STEPS,
  FRAME_RATES,
  LOOP_SECONDS,
  cycles,
  frameAt,
  frameCount,
  hash1,
  heldT01,
  mulberry32,
  nextLoopThatFits,
  pnoise,
  stepFits,
  t01,
} from '../../src/engine/clock';

const { min, max, step } = LOOP_SECONDS;
const LENGTHS = Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step);
const LOOPS = LENGTHS.flatMap((seconds) => FRAME_RATES.map((fps) => ({ seconds, fps })));

/** 1,000 random pairs that are the same every run, so a failure can be repeated. */
function randomPairs(): { count: number; seed: number }[] {
  const rng = mulberry32(2026);
  return Array.from({ length: 1000 }, () => ({
    count: 1 + Math.floor(rng() * 1000),
    seed: Math.floor(rng() * 2 ** 32),
  }));
}

describe('frames', () => {
  test('the allowed loops are 2 to 20 s in half-second steps, at 24 or 30 fps', () => {
    expect(LENGTHS).toHaveLength(37);
    expect([LENGTHS[0], LENGTHS[1], LENGTHS.at(-1)]).toEqual([2, 2.5, 20]);
    expect(FRAME_RATES).toEqual([24, 30]);
    expect(LENGTHS).toContain(LOOP_SECONDS.default);
  });

  test.each(LOOPS)('$seconds s at $fps fps is a whole number of frames', ({ seconds, fps }) => {
    const count = frameCount(seconds, fps);
    expect(Number.isInteger(count)).toBe(true);
    expect(count).toBe(seconds * fps);
  });

  test.each([2.01, 0, -2, NaN, Infinity])('a loop of %d s is refused', (seconds) => {
    expect(() => frameCount(seconds, 24)).toThrow(RangeError);
  });

  test('t01 runs from 0 to just under 1, and reaches exactly 1 after the last frame', () => {
    for (const { seconds, fps } of LOOPS) {
      const count = frameCount(seconds, fps);
      expect(t01(0, count)).toBe(0);
      expect(t01(count - 1, count)).toBeLessThan(1);
      expect(t01(count, count)).toBe(1);
    }
  });

  test('every frame of every allowed loop survives the trip to t01 and back', () => {
    const wrong: string[] = [];
    for (const { seconds, fps } of LOOPS) {
      const count = frameCount(seconds, fps);
      for (let frame = 0; frame < count; frame++) {
        const back = frameAt(t01(frame, count), count);
        if (back !== frame) wrong.push(`${seconds} s at ${fps} fps: ${frame} became ${back}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  test('a frame stays on screen until the next one starts, and the end wraps to frame 0', () => {
    expect(frameAt(0.999 / 144, 144)).toBe(0);
    expect(frameAt(1.001 / 144, 144)).toBe(1);
    expect(frameAt(143.999 / 144, 144)).toBe(143);
    expect(frameAt(1, 144)).toBe(0);
  });
});

describe('the animation step', () => {
  test('Off gives back exactly the same place, between frames too', () => {
    for (const place of [0, 0.123456789, 0.5, 0.999999, 1]) {
      expect(heldT01(place, 144, 1)).toBe(place);
    }
  });

  test('holds each group of frames at its first, in every loop the step fits', () => {
    const wrong: string[] = [];
    for (const { seconds, fps } of LOOPS) {
      const count = frameCount(seconds, fps);
      for (const step of ANIM_STEPS) {
        if (!stepFits(seconds, fps, step)) continue;
        // Up to and including `count`, the frame after the last, which has to be exactly 1.
        for (let frame = 0; frame <= count; frame++) {
          const held = heldT01(t01(frame, count), count, step);
          if (held !== t01(Math.floor(frame / step) * step, count)) {
            wrong.push(`${seconds} s at ${fps} fps, step ${step}: frame ${frame}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  test('every step fits every loop at 24 fps. At 30, only 3 always does', () => {
    for (const seconds of LENGTHS) {
      for (const step of ANIM_STEPS) expect(stepFits(seconds, 24, step)).toBe(true);
      expect(stepFits(seconds, 30, 3)).toBe(true);
      expect(stepFits(seconds, 30, 2)).toBe(Number.isInteger(seconds));
      expect(stepFits(seconds, 30, 4)).toBe(seconds % 2 === 0);
    }
  });

  test('the loop suggested instead always fits, and is allowed', () => {
    for (const { seconds, fps } of LOOPS) {
      for (const step of ANIM_STEPS) {
        const longer = nextLoopThatFits(seconds, fps, step);
        expect(LENGTHS).toContain(longer);
        expect(longer).toBeGreaterThanOrEqual(seconds);
        expect(stepFits(longer, fps, step)).toBe(true);
      }
    }
    expect(nextLoopThatFits(2.5, 30, 4)).toBe(4);
  });
});

describe('cycles', () => {
  test('is always a whole number of at least 1', () => {
    const rng = mulberry32(7);
    const rates = [0, 0.001, ...Array.from({ length: 200 }, () => rng() * 40)];
    for (const seconds of LENGTHS) {
      for (const rate of rates) {
        const count = cycles(seconds, rate);
        expect(Number.isInteger(count)).toBe(true);
        expect(count).toBeGreaterThanOrEqual(1);
      }
    }
  });

  test('is the whole number closest to the rate asked for', () => {
    expect(cycles(6, 1.4)).toBe(8);
    expect(cycles(6, 0.9)).toBe(5);
    expect(cycles(2, 0.1)).toBe(1);
  });
});

describe('pnoise', () => {
  test('is exactly the same at 0 and 1', () => {
    for (const { count, seed } of randomPairs()) {
      expect(pnoise(1, count, seed)).toBe(pnoise(0, count, seed));
    }
  });

  // Matching at exactly 1 isn't enough: the approach to the seam could still end in a jump.
  test('glides into the seam without a jump', () => {
    for (const { count, seed } of randomPairs()) {
      const before = pnoise(1 - 1e-9, count, seed);
      expect(Math.abs(before - pnoise(0, count, seed))).toBeLessThan(1e-6);
    }
  });

  test('stays from 0 up to 1', () => {
    const rng = mulberry32(11);
    for (const { count, seed } of randomPairs()) {
      const value = pnoise(rng(), count, seed);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  test.each([0, -1, 1.5, NaN, Infinity])('refuses %d cycles', (count) => {
    expect(() => pnoise(0.5, count, 1)).toThrow(RangeError);
  });
});

describe('mulberry32', () => {
  const sequence = (seed: number) => Array.from({ length: 1000 }, mulberry32(seed));

  test('the same seed always gives the same sequence', () => {
    expect(sequence(1337)).toEqual(sequence(1337));
  });

  test('different seeds give different sequences', () => {
    expect(sequence(1337)).not.toEqual(sequence(1338));
  });

  test('two generators with the same seed do not disturb each other', () => {
    const first = mulberry32(5);
    const second = mulberry32(5);
    const firstValues = [first(), first(), first()];
    expect([second(), second(), second()]).toEqual(firstValues);
  });

  test('values run from 0 up to 1', () => {
    const values = sequence(42);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });
});

// The prototype's town is built from these exact numbers, and step 1.7 has to match it.
describe('matches the prototype', () => {
  const html = readFileSync(new URL('../../reference/prototype.html', import.meta.url), 'utf8');
  const source = ['mulberry', 'hash1', 'pnoise'].map((name) => {
    const found = html.match(new RegExp(`^function ${name}\\(.*$`, 'm'));
    if (!found) throw new Error(`The prototype has no ${name} function.`);
    return found[0];
  });
  const prototype = new Function(`${source.join('\n')}\nreturn { mulberry, hash1, pnoise };`)() as {
    mulberry: typeof mulberry32;
    hash1: typeof hash1;
    pnoise: typeof pnoise;
  };

  // The seeds the prototype uses, plus the edges of the 32-bit range.
  test.each([1337, 77, 4242, 9, 55, 66, 0, -1, 2 ** 31, 2 ** 32 - 1])('mulberry32(%d)', (seed) => {
    const ours = Array.from({ length: 1000 }, mulberry32(seed));
    const theirs = Array.from({ length: 1000 }, prototype.mulberry(seed));
    expect(ours).toEqual(theirs);
  });

  test('hash1 and pnoise', () => {
    const rng = mulberry32(99);
    for (const { count, seed } of randomPairs()) {
      const time = rng();
      expect(hash1(seed, count)).toBe(prototype.hash1(seed, count));
      expect(pnoise(time, count, seed)).toBe(prototype.pnoise(time, count, seed));
    }
  });
});
