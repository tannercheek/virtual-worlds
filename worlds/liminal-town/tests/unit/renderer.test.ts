import { ColorManagement } from 'three';
import { describe, expect, test } from 'vitest';
import { RENDER_HEIGHTS, fitSize, renderSize } from '../../src/engine/renderer';

test('colour management is off', () => {
  expect(ColorManagement.enabled).toBe(false);
});

test.each(RENDER_HEIGHTS)('render height %i is 16:9 and scales cleanly to 1080 and 2160', (h) => {
  const { width, height } = renderSize(h);
  expect(height).toBe(h);
  expect(width * 9).toBe(height * 16);
  for (const output of [1080, 2160]) {
    expect(Number.isInteger(output / height)).toBe(true);
    expect(width * (output / height)).toBe((output * 16) / 9);
  }
});

describe('fitSize', () => {
  const picture = { width: 480, height: 270 };

  test('rounds down to a whole-number scale when that stays close to full size', () => {
    expect(fitSize(picture, { width: 1110, height: 900 }, 1)).toEqual({ width: 960, height: 540 });
  });

  test('fills the space when a whole-number scale would be much smaller', () => {
    const fitted = fitSize(picture, { width: 1400, height: 900 }, 1);
    expect(fitted).toEqual({ width: 1400, height: 787 });
  });

  test('counts real pixels on high-resolution screens', () => {
    // 3.5 real pixels per picture pixel rounds down to 3, which is 1.5 CSS pixels.
    expect(fitSize(picture, { width: 840, height: 900 }, 2)).toEqual({ width: 720, height: 405 });
  });

  test('is limited by whichever side runs out of room first', () => {
    expect(fitSize(picture, { width: 5000, height: 540 }, 1)).toEqual({ width: 960, height: 540 });
  });

  test('handles a hidden viewport', () => {
    expect(fitSize(picture, { width: 0, height: 0 }, 1)).toEqual({ width: 0, height: 0 });
  });
});
