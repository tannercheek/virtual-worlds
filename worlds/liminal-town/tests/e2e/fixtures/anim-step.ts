/** Runs in the page, served by Vite. Draws the town with motion held for several frames. */
import { frameAt, frameCount, t01, type FrameRate } from '../../../src/engine/clock';
import type { Shot } from '../../../src/engine/io';
import type { Params } from '../../../src/state/params';
import { compare, readPixels, type Difference } from './pixels';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

/** Everything that moves, turned up: rain, snow, gusts and flicker. */
export const EVERYTHING_MOVING: Partial<Params> = {
  rain: 1,
  snow: 1,
  wind: 1,
  wet: 1,
  lampFlicker: 1,
  interiorFlicker: 1,
};

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  const count = () => frameCount(town.params.loop, town.params.fps as FrameRate);
  return { town, canvas, count };
}

/** The frame at `place` just as the preview, a still or an export draws it. */
function draw(place: number): Uint8Array {
  const { town, canvas } = app();
  town.drawAt(place);
  return readPixels(canvas);
}

/** With Off: the app's own drawing against drawing the place itself, as before the setting. */
export function offAgainstBefore(view: View): Difference[] {
  const { town, canvas, count } = app();
  Object.assign(town.params, EVERYTHING_MOVING, { animStep: 1 });
  town.fly.setView(view);
  // Whole frames, the seam, and places between frames, which the preview shows.
  return [0, t01(1, count()), t01(7, count()), 0.29, 0.6180339, 1].map((place) => {
    const now = draw(place);
    town.renderer.render(place, frameAt(place, count()));
    return compare(now, readPixels(canvas));
  });
}

export interface Held {
  /** Each frame of the first group against frame 0. Must be nothing. */
  within: Difference[];
  /** The next group's first frame against frame 0. Must be something. */
  next: Difference;
  /** The loop's last frame against the first of its own group. Must be nothing. */
  lastGroup: Difference;
  /** The frame after the last against frame 0. Must be nothing. */
  seam: Difference;
}

export function held(view: View, animStep: number): Held {
  const { town, count } = app();
  // No grain, so `next` shows that the town itself moved.
  Object.assign(town.params, EVERYTHING_MOVING, { animStep, grain: 0 });
  town.fly.setView(view);
  const frame = (i: number) => draw(t01(i, count()));
  const first = frame(0);
  const within = Array.from({ length: animStep - 1 }, (_, i) => compare(first, frame(i + 1)));
  const next = compare(first, frame(animStep));
  const lastGroup = compare(frame(count() - animStep), frame(count() - 1));
  Object.assign(town.params, { grain: 0.3 });
  // Grain is held too, or the picture would still shimmer between steps.
  within.push(compare(frame(0), frame(animStep - 1)));
  return { within, next, lastGroup, seam: compare(frame(0), frame(count())) };
}

const LABEL = 24;

/** Six frames in a row, one row for each step, with crisp pixels. */
export function stepSheet(view: View, look: Partial<Params>, steps: readonly number[]): string {
  const { town, canvas, count } = app();
  Object.assign(town.params, look);
  town.fly.setView(view);
  const { width, height } = canvas;
  const sheet = document.createElement('canvas');
  sheet.width = width * 6;
  sheet.height = (height + LABEL) * steps.length;
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '14px sans-serif';
  context.fillStyle = '#ddd';
  steps.forEach((animStep, row) => {
    town.params.animStep = animStep;
    for (let i = 0; i < 6; i++) {
      town.drawAt(t01(i, count()));
      const y = row * (height + LABEL);
      context.fillText(`step ${animStep === 1 ? 'Off' : animStep}, frame ${i}`, i * width + 6, y + 16);
      context.drawImage(canvas, i * width, y + LABEL);
    }
  });
  return sheet.toDataURL('image/png');
}
