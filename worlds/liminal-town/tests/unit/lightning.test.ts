import { Color } from 'three';
import { describe, expect, test } from 'vitest';
import { ANIM_STEPS, FRAME_RATES, LOOP_SECONDS, frameCount, heldT01, stepFits, t01 } from '../../src/engine/clock';
import {
  FLASH_SECONDS,
  LIGHTNING_COLOR,
  doubleFlicker,
  flashCount,
  flashes,
  lightningAt,
  updateLightning,
} from '../../src/engine/lightning';
import { psxGlobals } from '../../src/engine/psx-material';
import { entryFor } from '../../src/state/params';
import { NOT_IN_MOODS } from '../../src/state/moods';

const loopLengths: number[] = [];
for (let seconds = LOOP_SECONDS.min; seconds <= LOOP_SECONDS.max; seconds += LOOP_SECONDS.step) {
  loopLengths.push(seconds);
}
const AMOUNTS = [0.01, 0.25, 0.5, 0.75, 1];

describe('when flashes fall', () => {
  test('none at 0, at least one above it, and more as the setting and the loop grow', () => {
    for (const seconds of loopLengths) {
      expect(flashes(seconds, 0)).toEqual([]);
      const counts = AMOUNTS.map((amount) => flashCount(seconds, amount));
      expect(counts[0]).toBeGreaterThanOrEqual(1);
      expect(counts).toEqual([...counts].sort((a, b) => a - b));
    }
    expect(flashCount(6, 1)).toBe(2);
    expect(flashCount(20, 1)).toBe(5);
  });

  test.each(loopLengths)('in a %s s loop, every flash starts and ends inside the loop, well apart', (seconds) => {
    for (const amount of AMOUNTS) {
      const starts = flashes(seconds, amount).map(({ start }) => start);
      expect(starts[0]).toBeGreaterThan(0.25);
      expect((starts.at(-1) ?? 0) + FLASH_SECONDS).toBeLessThan(seconds);
      // Two flickers a flash, so with starts over a second apart (the join included), no second
      // of video ever has more than three flickers: the usual limit for flashing pictures.
      const next = [...starts.slice(1), (starts[0] ?? 0) + seconds];
      starts.forEach((start, i) => expect((next[i] ?? 0) - start).toBeGreaterThan(1.2));
    }
  });

  test('the same loop always gets the same flashes', () => {
    expect(flashes(12, 0.8)).toEqual(flashes(12, 0.8));
  });

  test('the loop joins in the dark', () => {
    for (const seconds of loopLengths) {
      expect(lightningAt(0, seconds, 1).strength).toBe(0);
      expect(lightningAt(1, seconds, 1)).toEqual(lightningAt(0, seconds, 1));
    }
  });
});

test('a flash is two flickers: bright, dim, brighter, then a soft fade', () => {
  expect(doubleFlicker(-0.01)).toBe(0);
  expect(doubleFlicker(0.02)).toBeCloseTo(0.7);
  expect(doubleFlicker(0.2)).toBeLessThan(0.1);
  expect(doubleFlicker(0.23)).toBe(1);
  expect(doubleFlicker(0.6)).toBeLessThan(0.4);
  expect(doubleFlicker(FLASH_SECONDS)).toBeCloseTo(0);
});

test('no frame rate or animation step can miss a flash', () => {
  for (const fps of FRAME_RATES) {
    for (const step of ANIM_STEPS) {
      for (const seconds of loopLengths.filter((length) => stepFits(length, fps, step))) {
        const count = frameCount(seconds, fps);
        for (const { start } of flashes(seconds, 1)) {
          let best = 0;
          for (let frame = 0; frame < count; frame++) {
            const place = heldT01(t01(frame, count), count, step);
            if (place * seconds < start || place * seconds > start + FLASH_SECONDS) continue;
            best = Math.max(best, lightningAt(place, seconds, 1).strength);
          }
          expect(best).toBeGreaterThan(0.45);
        }
      }
    }
  }
});

describe('what a flash lights', () => {
  const { uFogColor, uAmbient, uSunCol, uFlash, uFlashLight, uFlashDir } = psxGlobals;
  const [flash] = flashes(6, 1);
  const peak = ((flash?.start ?? 0) + 0.23) / 6;
  const setMood = (fog: string, ambient: number) => {
    uFogColor.value.set(fog);
    uAmbient.value.setScalar(ambient);
    uSunCol.value.setScalar(0);
  };

  test('nothing between flashes', () => {
    setMood('#262421', 0.1);
    updateLightning(0, 6, 1);
    expect(uFlash.value).toBe(0);
    expect(uFlashLight.value.getHex()).toBe(0);
    expect(uFogColor.value.getHexString()).toBe('262421');
  });

  test('the fog brightens, never past the lightning’s own colour, and the light has a side', () => {
    setMood('#262421', 0.1);
    updateLightning(peak, 6, 1);
    const own = new Color(LIGHTNING_COLOR);
    expect(uFogColor.value.r).toBeGreaterThan(new Color('#262421').r + 0.1);
    for (const channel of ['r', 'g', 'b'] as const) expect(uFogColor.value[channel]).toBeLessThan(own[channel]);
    expect(uFlashDir.value.length()).toBeCloseTo(1);
  });

  test('the brighter the mood, the less a flash adds', () => {
    setMood('#262421', 0.1);
    updateLightning(peak, 6, 1);
    const night = uFlashLight.value.g;
    setMood('#8d9294', 0.65);
    updateLightning(peak, 6, 1);
    expect(uFlashLight.value.g).toBeLessThan(night / 2);
    setMood('#8d9294', 1.5);
    updateLightning(peak, 6, 1);
    expect(uFlashLight.value.g).toBe(0);
  });
});

test('Lightning is a weather setting, off by default, that moods can hold', () => {
  expect(entryFor('lightning')).toMatchObject({ type: 'range', group: 'Weather', min: 0, max: 1, default: 0 });
  expect(NOT_IN_MOODS).not.toContain('lightning');
});
