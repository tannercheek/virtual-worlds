/** Runs in the page, served by Vite. Pictures of the prop gallery (step 2.4). */
import { aimAt } from '../../../src/engine/camera';
import type { Shot } from '../../../src/engine/io';
import { PROPS } from '../../../src/world/props';
import { BAYS, bayView, galleryLayout, type Spot } from '../../../src/world/zones/prop-gallery';
import { readPixels } from './pixels';

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

type Vec3 = [number, number, number];

/** A camera that shows one prop whole, from a little to its right and above. */
export function spotShot(spot: Spot): Shot {
  const { width, height, length } = PROPS[spot.id].size;
  if (spot.bay === 'landmark') {
    // The gallery's own view of the water tower is the close-up: anything further off is fog.
    const bounds = galleryLayout().bays.find(({ bay }) => bay.id === 'landmark');
    if (bounds) return { id: `prop-${spot.id}`, name: PROPS[spot.id].name, area: 'prop-gallery', ...bayView(bounds) };
  }
  const fov = 50;
  const half = Math.tan(((fov / 2) * Math.PI) / 180);
  const span = Math.max(height / (2 * half), Math.max(width, length * 0.6) / (2 * half * (16 / 9)));
  const distance = Math.max(span * 1.35 + 0.6, 1.6);
  const middle: Vec3 = [spot.x, spot.y + height * 0.5, spot.z];
  // From above the name boards and the row in front. Under the ceiling in a room.
  const indoors = BAYS.find((bay) => bay.id === spot.bay)?.kind === 'room';
  // Low things, such as a manhole, from steeply above, or their name board hides them.
  const above = middle[1] + distance * (height < 0.5 ? 1.1 : 0.4);
  const p: Vec3 = [spot.x + distance * 0.3, indoors ? Math.min(above, 2.3) : above, spot.z + length / 2 + distance * 0.85];
  return { id: `prop-${spot.id}`, name: PROPS[spot.id].name, area: 'prop-gallery', p, fov, ...aimAt(p, middle) };
}

/** How varied a picture is: the spread of its brightness, out of 255. Flat black or fog is near 0. */
export function spread(pixels: Uint8Array): number {
  let sum = 0;
  let squares = 0;
  const count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    const light = ((pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0)) / 3;
    sum += light;
    squares += light * light;
  }
  const mean = sum / count;
  return Math.sqrt(Math.max(0, squares / count - mean * mean));
}

/** Draws each shot and says how varied the picture is, and how many draw calls it took. */
export function drawShots(shots: readonly Shot[]): { id: string; spread: number; calls: number }[] {
  const { town, canvas } = app();
  return shots.map((shot) => {
    town.fly.setView(shot);
    town.renderer.render(0.37, 53);
    const pixels = readPixels(canvas);
    return { id: shot.id, spread: spread(pixels), calls: town.renderer.stats.calls };
  });
}

const SCALE = 2;
const LABEL = 28;
const COLUMNS = 4;

/** Every prop in one bay, each framed on its own, four across at twice the size. */
export function closeUps(bay: string): string {
  const { town, canvas } = app();
  const spots = galleryLayout().spots.filter((spot) => spot.bay === bay);
  const cellWidth = canvas.width * SCALE;
  const cellHeight = canvas.height * SCALE;
  const sheet = document.createElement('canvas');
  sheet.width = cellWidth * COLUMNS;
  sheet.height = (cellHeight + LABEL) * Math.ceil(spots.length / COLUMNS);
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '16px sans-serif';
  spots.forEach((spot, i) => {
    town.fly.setView(spotShot(spot));
    town.renderer.post.apply(town.params);
    town.renderer.render(0.37, 53);
    const x = (i % COLUMNS) * cellWidth;
    const y = Math.floor(i / COLUMNS) * (cellHeight + LABEL);
    const spec = PROPS[spot.id];
    const imported = 'model' in spec && town.models.has(spec.model) ? ' (imported model)' : '';
    context.fillStyle = '#ddd';
    context.fillText(`${spec.name}${imported}`, x + 8, y + 19);
    context.drawImage(canvas, x, y + LABEL, cellWidth, cellHeight);
  });
  return sheet.toDataURL('image/png');
}
