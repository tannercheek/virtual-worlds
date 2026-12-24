/** Runs in the page, served by Vite. Draws the town merged and unmerged, and compares them. */
import { TownRenderer } from '../../../src/engine/renderer';
import type { Shot } from '../../../src/engine/io';
import { loadModels } from '../../../src/world/assets/loader';
import { loadTextures } from '../../../src/world/textures';
import { createTown } from '../../../src/world/town';
import { compare, readPixels, type Difference } from './pixels';

export interface BatchComparison extends Difference {
  /** Draw calls with and without batching. */
  calls: { batched: number; unbatched: number };
}

/**
 * Draws `shot` with the app's own (batched) town, then with a second town built without
 * batching, using the same settings, camera and moment in the loop.
 */
export async function compareBatching(shot: Shot, t01: number): Promise<BatchComparison> {
  const app = window.__town;
  if (!app) throw new Error('The app has no test hooks.');
  const camera = app.fly.camera;
  app.fly.setView(shot);

  // The same imported models as the app, so only the merging differs.
  const plain = createTown(await loadTextures(), app.params, { batch: false, models: await loadModels() });
  const canvas = document.createElement('canvas');
  const unbatched = new TownRenderer({
    canvas,
    view: document.createElement('div'),
    scene: plain.scene,
    camera,
    update: (at) => plain.update(at, camera),
  });

  const draw = (renderer: TownRenderer, target: HTMLCanvasElement) => {
    renderer.render(t01, 0);
    return readPixels(target);
  };
  const screen = document.querySelector<HTMLCanvasElement>('#screen');
  if (!screen) throw new Error('The page has no picture.');
  const batchedPixels = draw(app.renderer, screen);
  const batchedCalls = app.renderer.stats.calls;
  const unbatchedPixels = draw(unbatched, canvas);
  return {
    ...compare(batchedPixels, unbatchedPixels),
    calls: { batched: batchedCalls, unbatched: unbatched.stats.calls },
  };
}
