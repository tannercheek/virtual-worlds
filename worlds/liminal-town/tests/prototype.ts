import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../reference/prototype.html', import.meta.url), 'utf8');

/** Part of the prototype's own code, from one marker up to the next, to run beside ours. */
export function prototypeCode(from: string, to: string): string {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`The prototype has no "${from}" … "${to}" section.`);
  return html.slice(start, end);
}

/** Its random numbers and textures. Running it leaves every texture in a variable called `TX`. */
export const PROTOTYPE_TEXTURES = prototypeCode(
  '/* ---------------- deterministic helpers',
  '/* ---------------- renderer, targets',
);

/** Its shared shader values (`G`), shaders, and material function (`M`). `M` needs `TX`. */
export const PROTOTYPE_MATERIAL = prototypeCode(
  'let W=480,H=270;',
  '/* ---------------- materials',
);

/** What we call each of the prototype's textures. */
export const PIXEL_NAMES = {
  asphalt: 'asphalt',
  concrete: 'concrete',
  brick: 'redBrick',
  brick2: 'brownBrick',
  stucco: 'warmStucco',
  stucco2: 'greenStucco',
  diner: 'dinerStucco',
  siding: 'blueSiding',
  siding2: 'beigeSiding',
  gravel: 'gravel',
  shingle: 'shingles',
  grass: 'grass',
  dirt: 'dirt',
  foliage: 'foliage',
  bark: 'bark',
  wood: 'wood',
  metal: 'metal',
  corrugated: 'corrugated',
  window: 'windowPane',
  fence: 'chainLink',
  laundry: 'laundromat',
  checker: 'checkerFloor',
  wall: 'dinerWall',
  ceiling: 'ceilingTiles',
  vinyl: 'vinyl',
  formica: 'formica',
  paint: 'whitePaint',
  yellow: 'yellowPaint',
  drops: 'glassDrops',
} as const;

export const SIGN_NAMES = {
  neon: 'laundryNeon',
  dinerSign: 'dinerSign',
  closed: 'closedSign',
  lease: 'leaseSign',
  menu: 'menuBoard',
  clock: 'clockFace',
} as const;
