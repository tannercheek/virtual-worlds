import { describe, expect, it } from 'vitest';
import { fitSize, RENDER_HEIGHTS, renderSize } from '../../src/engine/renderer';
import { GUIDE_SHAPES, guideSize, type GuideShape } from '../../src/ui/frame-guides';

/** PLAN step 6.1b. */
describe('frame guides', () => {
  const windows = [{ width: 1110, height: 843 }, { width: 700, height: 900 }, { width: 2560, height: 700 }];
  // Every render size, and how big the preview shows it in a few windows.
  const pictures = RENDER_HEIGHTS.flatMap((height) => [
    renderSize(height),
    ...windows.flatMap((view) => [1, 2].map((ratio) => fitSize(renderSize(height), view, ratio))),
  ]);

  for (const [shape, ratio] of Object.entries(GUIDE_SHAPES)) {
    it(`${shape} has the right proportions and fits inside every picture`, () => {
      for (const picture of pictures) {
        const size = guideSize(shape as GuideShape, picture);
        expect(Math.abs(size.width - size.height * ratio)).toBeLessThanOrEqual(1);
        expect(size.height).toBe(picture.height);
        expect(size.width).toBeLessThanOrEqual(picture.width + 0.5);
      }
    });
  }
});
