/** Runs in the page, served by Vite. Draws the town with and without ground mist. */
import type { Shot } from '../../../src/engine/io';
import { compare, readPixels, type Difference } from './pixels';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

function draw(t01: number): Uint8Array {
  const { town, canvas } = app();
  town.renderer.render(t01, 0);
  return readPixels(canvas);
}

/** Full mist with full rain and wind: the frame at t01 = 0 against t01 = 1, and midway. */
export function mistSeam(view: View): { seam: Difference; midway: Difference } {
  const { town } = app();
  Object.assign(town.params, { mist: 1, mistHeight: 3, rain: 1, wind: 1 });
  town.fly.setView(view);
  const start = draw(0);
  return { seam: compare(start, draw(1)), midway: compare(start, draw(0.5)) };
}

export interface MistEffects {
  /** With no mist, its height does nothing: the picture is the same as before mist existed. */
  heightWithoutMist: Difference;
  /** Mist changes the picture. */
  mistOn: Difference;
  /** The height changes where the mist reaches. */
  heightWithMist: Difference;
}

export function mistEffects(view: View, t01 = 0.37): MistEffects {
  const { town } = app();
  town.fly.setView(view);
  Object.assign(town.params, { mist: 0, mistHeight: 3 });
  const none = draw(t01);
  town.params.mistHeight = 9;
  const heightWithoutMist = compare(none, draw(t01));
  Object.assign(town.params, { mist: 0.8, mistHeight: 1 });
  const low = draw(t01);
  Object.assign(town.params, { mist: 0.8, mistHeight: 9 });
  const high = draw(t01);
  return {
    heightWithoutMist,
    mistOn: compare(none, low),
    heightWithMist: compare(low, high),
  };
}
