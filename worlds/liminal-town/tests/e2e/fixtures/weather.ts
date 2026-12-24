/** Runs in the page, served by Vite. Draws the town in different weather. */
import type { Shot } from '../../../src/engine/io';
import type { Params } from '../../../src/state/params';
import rainLate from '../../../presets/moods/rain-late.json';
import snowNight from '../../../presets/moods/snow-night.json';
import sodiumNight from '../../../presets/moods/sodium-night.json';
import { compare, readPixels, type Difference } from './pixels';

/** The weather columns of the contact sheet: three of the built-in moods (DESIGN §4.4). */
export const LOOKS: Record<'clear' | 'rain' | 'snow', Partial<Params>> = {
  clear: sodiumNight.values as Partial<Params>,
  rain: rainLate.values as Partial<Params>,
  snow: snowNight.values as Partial<Params>,
};

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

/** Frame 0 every time, so the grain is the same and only the loop position differs. */
function draw(t01: number): Uint8Array {
  const { town, canvas } = app();
  town.renderer.render(t01, 0);
  return readPixels(canvas);
}

export interface Seam {
  /** The frame at t01 = 0 against t01 = 1. Must be nothing. */
  seam: Difference;
  /** The frame at t01 = 0 against the middle of the loop. Must be something. */
  midway: Difference;
}

/** Full rain, full snow and full wind at once, so every moving part is tested together. */
export function weatherSeam(view: View): Seam {
  const { town } = app();
  Object.assign(town.params, { rain: 1, snow: 1, wind: 1 });
  town.fly.setView(view);
  const start = draw(0);
  return { seam: compare(start, draw(1)), midway: compare(start, draw(0.5)) };
}

/** The same frame dry and in full rain and snow. */
export function withAndWithoutWeather(view: View, t01 = 0.37): Difference {
  const { town } = app();
  town.fly.setView(view);
  Object.assign(town.params, { rain: 0, snow: 0 });
  const dry = draw(t01);
  Object.assign(town.params, { rain: 1, snow: 1 });
  return compare(dry, draw(t01));
}

const SCALE = 2;
const LABEL = 28;

/**
 * Each shot in each look, as a grid at twice the size with crisp pixels. Shots are rows and
 * looks are columns, unless `across` puts the shots across.
 */
export function weatherSheet(
  shots: readonly Shot[],
  lookList: Record<string, Partial<Params>> = LOOKS,
  across = false,
): string {
  const { town, canvas } = app();
  const looks = Object.entries(lookList);
  const defaults = { ...town.params };
  const cellWidth = canvas.width * SCALE;
  const cellHeight = canvas.height * SCALE;

  const sheet = document.createElement('canvas');
  const [columns, rows] = across ? [shots.length, looks.length] : [looks.length, shots.length];
  sheet.width = cellWidth * columns;
  sheet.height = (cellHeight + LABEL) * rows;
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '16px sans-serif';

  shots.forEach((shot, shotIndex) => {
    looks.forEach(([name, look], lookIndex) => {
      const [column, row] = across ? [shotIndex, lookIndex] : [lookIndex, shotIndex];
      Object.assign(town.params, defaults, look);
      town.fly.setView(shot);
      town.renderer.post.apply(town.params);
      town.renderer.render(0.37, 53);
      const x = column * cellWidth;
      const y = row * (cellHeight + LABEL);
      context.fillStyle = '#ddd';
      context.fillText(`${shot.name} in ${name}`, x + 8, y + 19);
      context.drawImage(canvas, x, y + LABEL, cellWidth, cellHeight);
    });
  });
  Object.assign(town.params, defaults);
  return sheet.toDataURL('image/png');
}
