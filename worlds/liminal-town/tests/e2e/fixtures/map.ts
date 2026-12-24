/** Runs in the page, served by Vite. Draws the whole map from straight above, with labels. */
import { LinearSRGBColorSpace, WebGLRenderer } from 'three';
import overcast from '../../../presets/moods/overcast.json';
import { topDownCamera, type MapArea } from '../../../src/engine/map-camera';
import { psxGlobals } from '../../../src/engine/psx-material';
import type { Params } from '../../../src/state/params';
import { ROADS, ZONES, centreLine, type Vec2 } from '../../../src/world/layout';

/** The world square, and the lake beyond it out to z −700. */
const AREA: MapArea = { x0: -460, x1: 460, z0: -720, z1: 460 };
const PIXELS_PER_METRE = 1.25;

export interface MapPicture {
  png: string;
  /** How many different colours the land itself came out in. A blank map has one or two. */
  colours: number;
}

/** In daylight with no fog, so everything shows. Only for this picture: the app never looks like this. */
export function drawMap(): MapPicture {
  const { canvas: sheet, colours } = drawFromAbove(AREA, PIXELS_PER_METRE);
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  label(context);
  return { png: sheet.toDataURL('image/png'), colours };
}

/**
 * One area seen from straight above in the same daylight, for a closer plan of it, with a
 * 10 m grid so plots can be read off. The grid's lines every 50 m are brighter.
 */
export function drawPlan(area: MapArea, pixelsPerMetre: number): string {
  const { canvas } = drawFromAbove(area, pixelsPerMetre);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.font = '600 12px sans-serif';
  for (let x = Math.ceil(area.x0 / 10) * 10; x <= area.x1; x += 10) {
    const px = (x - area.x0) * pixelsPerMetre;
    context.fillStyle = x % 50 === 0 ? 'rgba(255,210,122,0.7)' : 'rgba(255,255,255,0.18)';
    context.fillRect(px, 0, 1, canvas.height);
    if (x % 50 === 0) context.fillText(`x ${x}`, px + 3, 12);
  }
  for (let z = Math.ceil(area.z0 / 10) * 10; z <= area.z1; z += 10) {
    const pz = (z - area.z0) * pixelsPerMetre;
    context.fillStyle = z % 50 === 0 || z === 0 ? 'rgba(255,210,122,0.7)' : 'rgba(255,255,255,0.18)';
    context.fillRect(0, pz, canvas.width, 1);
    context.fillText(`z ${z}`, 3, pz - 3);
  }
  return canvas.toDataURL('image/png');
}

function drawFromAbove(area: MapArea, pixelsPerMetre: number): { canvas: HTMLCanvasElement; colours: number } {
  const town = window.__town;
  if (!town) throw new Error('The app has no test hooks.');
  const daylight: Partial<Params> = {
    ...(overcast.values as Partial<Params>),
    ambient: 1.25,
    moon: 0.45,
    rain: 0,
    snow: 0,
    snowCover: 0,
    wet: 0,
  };
  Object.assign(town.params, daylight);
  // Sets every shared value from the settings, then the map's own: no fog, no wobble.
  town.renderer.prepare(0, 0);
  const width = Math.round((area.x1 - area.x0) * pixelsPerMetre);
  const height = Math.round((area.z1 - area.z0) * pixelsPerMetre);
  psxGlobals.uFogDensity.value = 0;
  psxGlobals.uSnap.value = 0;
  psxGlobals.uAffine.value = 0;
  psxGlobals.uRes.value.set(width, height);

  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setSize(width, height, false);
  renderer.render(town.scene, topDownCamera(area));

  const sheet = document.createElement('canvas');
  sheet.width = width;
  sheet.height = height;
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.drawImage(canvas, 0, 0);
  const colours = countColours(context.getImageData(0, 0, width, height).data);
  renderer.dispose();
  return { canvas: sheet, colours };
}

function countColours(data: Uint8ClampedArray): number {
  const seen = new Set<number>();
  for (let i = 0; i < data.length; i += 4 * 97) {
    seen.add(((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
  }
  return seen.size;
}

const toPixels = ([x, z]: Vec2): Vec2 => [
  (x - AREA.x0) * PIXELS_PER_METRE,
  (z - AREA.z0) * PIXELS_PER_METRE,
];

/** Area outlines and names, road names, a north arrow and a scale, drawn over the picture. */
function label(context: CanvasRenderingContext2D): void {
  const text = (words: string, at: Vec2, size: number, angle = 0, colour = '#f4efe2') => {
    const [x, y] = toPixels(at);
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.font = `600 ${size}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = 4;
    context.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    context.strokeText(words, 0, 0);
    context.fillStyle = colour;
    context.fillText(words, 0, 0);
    context.restore();
  };

  context.setLineDash([6, 4]);
  context.lineWidth = 2;
  context.strokeStyle = '#ffd27a';
  for (const zone of ZONES) {
    const [x0, z0] = toPixels([zone.bounds.x0, zone.bounds.z0]);
    const [x1, z1] = toPixels([zone.bounds.x1, zone.bounds.z1]);
    context.strokeRect(x0, z0, x1 - x0, z1 - z0);
  }
  context.setLineDash([]);
  for (const zone of ZONES) {
    const { x0, x1, z0, z1 } = zone.bounds;
    // The suburbs' middle is Maple Ct, so its name goes beside it.
    const at: Vec2 = zone.id === 'suburbs' ? [220, 60] : [(x0 + x1) / 2, (z0 + z1) / 2];
    text(zone.name.toUpperCase(), at, 15, 0, '#ffd27a');
  }

  const road = '#bfe3ff';
  text('ROUTE 9', [-330, -14], 15, 0, road);
  text('MAIN ST', [-62, -14], 13, 0, road);
  text('MAIN ST', [330, -14], 15, 0, road);
  text('ELM ST', [-50, -180], 15, -Math.PI / 2, road);
  text('ELM ST', [-50, 140], 15, -Math.PI / 2, road);
  text('MAPLE CT', [186, 45], 13, -Math.PI / 2, road);
  const lake = centreLine(ROADS.lake);
  const bend = lake[Math.floor(lake.length * 0.4)] ?? [0, -240];
  text('LAKE RD', [bend[0] - 14, bend[1] + 14], 13, -0.6, road);

  for (const at of [[-300, -200], [320, -260], [-320, 260], [330, 300], [-250, 120]] as Vec2[]) {
    text('FOREST', at, 15, 0, '#b8d8a8');
  }
  text('LAKE', [50, -560], 22, 0, '#9fc4d8');
  text('(beyond the map: mountains)', [50, -705], 13, 0, '#9fc4d8');

  // North arrow and a 100 m scale, top left.
  text('N ↑', [-430, -690], 20);
  const [sx, sy] = toPixels([-440, -660]);
  context.fillStyle = '#f4efe2';
  context.fillRect(sx, sy, 100 * PIXELS_PER_METRE, 4);
  text('100 m', [-390, -648], 13);
  text('Liminal Town: the map from above (daylight, no fog)', [0, 445], 16);
}
