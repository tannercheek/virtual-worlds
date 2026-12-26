/** Runs in the page, served by Vite. Draws the town as lightning lights it. */
import { frameCount, t01, type FrameRate } from '../../../src/engine/clock';
import type { Shot } from '../../../src/engine/io';
import { FLASH_SECONDS, flashes } from '../../../src/engine/lightning';
import type { Params } from '../../../src/state/params';
import { compare, readPixels, type Difference } from './pixels';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;
type Look = Partial<Params>;

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

function show(view: View, look: Look): void {
  const { town } = app();
  Object.assign(town.params, look, { fov: view.fov });
  town.fly.setView(view);
}

function draw(place: number): Uint8Array {
  const { town, canvas } = app();
  town.drawAt(place);
  return readPixels(canvas);
}

export interface Light {
  /** The picture's average brightness, out of 255. */
  mean: number;
  /** The share of pixels that are as good as white. */
  white: number;
}

function light(pixels: Uint8Array): Light {
  let total = 0;
  let white = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r = 0, g = 0, b = 0] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    total += 0.299 * r + 0.587 * g + 0.114 * b;
    if (Math.min(r, g, b) >= 247) white++;
  }
  const count = pixels.length / 4;
  return { mean: total / count, white: white / count };
}

export interface LoopCheck {
  /** The loop's end against its start. Must be nothing. */
  seam: Difference;
  /** A frame between flashes, against the same frame with Lightning 0. Must be nothing. */
  between: Difference;
  /** The brightest moment of the brightest flash, with and without the lightning. */
  dark: Light;
  lit: Light;
}

const peakPlace = (start: number, loop: number) => (start + 0.24) / loop;

export function loopCheck(view: View, look: Look): LoopCheck {
  const { town } = app();
  const amount = 1;
  show(view, { ...look, lightning: amount });
  const { loop } = town.params;
  const seam = compare(draw(0), draw(1));
  const list = flashes(loop, amount);
  const brightest = [...list].sort((a, b) => b.peak - a.peak)[0];
  if (!brightest) throw new Error('No flashes.');
  const quiet = (brightest.start + FLASH_SECONDS + 0.01) / loop;
  const peak = peakPlace(brightest.start, loop);
  const [quietLit, lit] = [draw(quiet), light(draw(peak))];
  town.params.lightning = 0;
  return { seam, between: compare(quietLit, draw(quiet)), dark: light(draw(peak)), lit };
}

/** The average brightness of every frame of the loop. */
export function meanOfEachFrame(view: View, look: Look): Light[] {
  const { town } = app();
  show(view, look);
  const count = frameCount(town.params.loop, town.params.fps as FrameRate);
  return Array.from({ length: count }, (_, i) => light(draw(t01(i, count))));
}

const LABEL = 22;

function sheetOf(columns: number, rows: number) {
  const { canvas } = app();
  const sheet = document.createElement('canvas');
  sheet.width = canvas.width * columns;
  sheet.height = (canvas.height + LABEL) * rows;
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '14px sans-serif';
  context.fillStyle = '#ddd';
  const put = (column: number, row: number, label: string) => {
    context.fillText(label, column * canvas.width + 6, row * (canvas.height + LABEL) + 16);
    context.drawImage(canvas, column * canvas.width, row * (canvas.height + LABEL) + LABEL);
  };
  return { put, url: () => sheet.toDataURL('image/png') };
}

/** Each shot and look with no lightning, then at the peak of the loop's first flash. */
export function peakSheet(views: readonly { name: string; view: View; look: Look }[]): string {
  const { town } = app();
  const { put, url } = sheetOf(4, Math.ceil(views.length / 2));
  views.forEach(({ name, view, look }, i) => {
    show(view, look);
    const { loop } = town.params;
    const place = peakPlace(flashes(loop, 1)[0]?.start ?? 0, loop);
    [0, 1].forEach((lightning) => {
      town.params.lightning = lightning;
      draw(place);
      put((i % 2) * 2 + lightning, Math.floor(i / 2), `${name}${lightning ? ', flash' : ''}`);
    });
  });
  return url();
}

/** The first flash, frame by frame. */
export function flashStrip(view: View, look: Look, frames: number): string {
  const { town } = app();
  show(view, { ...look, lightning: 1 });
  const { loop } = town.params;
  const count = frameCount(loop, town.params.fps as FrameRate);
  const first = Math.floor(((flashes(loop, 1)[0]?.start ?? 0) / loop) * count);
  const { put, url } = sheetOf(4, Math.ceil(frames / 4));
  for (let i = 0; i < frames; i++) {
    draw(t01(first + i, count));
    put(i % 4, Math.floor(i / 4), `frame ${first + i}`);
  }
  return url();
}
