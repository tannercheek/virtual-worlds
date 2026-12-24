/** Runs in the page, served by Vite. Puts each reference picture beside the town in its mood. */
import type { Shot } from '../../../src/engine/io';
import type { Params } from '../../../src/state/params';

export interface RefRow {
  /** The reference picture, served from the project (`/reference/moodboard/...`). */
  picture: string;
  /** What the row is, written over the reference. */
  title: string;
  look: Partial<Params>;
  views: readonly Shot[];
}

const SCALE = 2;
const LABEL = 28;

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/**
 * One row per reference: the picture first, then each view in the mood made from it. The
 * reference is fitted to the same size as a render, so the two are judged at the same scale.
 */
export async function refSheet(rows: readonly RefRow[]): Promise<string> {
  const { town, canvas } = app();
  const defaults = { ...town.params };
  const cellWidth = canvas.width * SCALE;
  const cellHeight = canvas.height * SCALE;
  const columns = Math.max(...rows.map((row) => row.views.length)) + 1;

  const sheet = document.createElement('canvas');
  sheet.width = cellWidth * columns;
  sheet.height = (cellHeight + LABEL) * rows.length;
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '16px sans-serif';

  for (const [rowIndex, row] of rows.entries()) {
    const y = rowIndex * (cellHeight + LABEL);
    const picture = await load(row.picture);
    // Photos are smoothed when fitted; renders keep their crisp pixels.
    context.imageSmoothingEnabled = true;
    const fit = Math.min(cellWidth / picture.width, cellHeight / picture.height);
    const [w, h] = [picture.width * fit, picture.height * fit];
    context.drawImage(picture, (cellWidth - w) / 2, y + LABEL + (cellHeight - h) / 2, w, h);
    context.fillStyle = '#ddd';
    context.fillText(row.title, 8, y + 19);

    context.imageSmoothingEnabled = false;
    for (const [viewIndex, view] of row.views.entries()) {
      Object.assign(town.params, defaults, row.look);
      town.fly.setView(view);
      town.renderer.post.apply(town.params);
      town.renderer.render(0.37, 53);
      const x = (viewIndex + 1) * cellWidth;
      context.fillStyle = '#ddd';
      context.fillText(view.name, x + 8, y + 19);
      context.drawImage(canvas, x, y + LABEL, cellWidth, cellHeight);
    }
  }
  Object.assign(town.params, defaults);
  return sheet.toDataURL('image/png');
}
