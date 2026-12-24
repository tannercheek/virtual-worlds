import { mulberry32 } from '../../engine/clock';
import { GROUND_Y, ZONES, distanceToLine, insideRing, type Rect, type Vec2 } from '../layout';

/**
 * Where everything in the park stands (step 4.5, DESIGN §14, SPEC §9): plain data, shared by
 * the builder, its clutter and the tests. Metres; +x is east, −z is north.
 *
 * A two-lobed pond sits in the middle of the plot, with a footbridge over its narrow waist.
 * A path rings it, joined by the entrance from Elm St, a second path from the plot's south-west
 * corner, a spur to the gazebo on the east lawn, and the path north into the trees, which ends
 * at the trail head on the plot's north edge, where the forest begins.
 */

export const PARK_BOUNDS = ZONES.find((zone) => zone.id === 'park')?.bounds as Rect;

/** Just above the bare ground, as the apartments' lawns are. */
export const LAWN_Y = GROUND_Y + 0.02;
/** The pond's surface: above the lawn it's cut into, below its edging stones' tops. */
export const WATER_Y = 0;
export const EDGING = { width: 0.3, height: 0.12 } as const;
/** The ring round the pond. Every other path is a little lower, so where they meet the ring is on top. */
export const RING_Y = 0.01;
export const PATH_Y = 0;
/** Where Elm St's east sidewalk ends: the entrances cross the verge to here (D22, D50). */
export const ELM_SIDEWALK_X = -29;

/* ---------------------------------------------------------------- curves */

/** A smooth curve through `points`, about every `step` metres. Closed curves join their ends. */
export function smooth(points: readonly Vec2[], step: number, closed: boolean): Vec2[] {
  const n = points.length;
  const at = (i: number): Vec2 => {
    if (closed) return points[((i % n) + n) % n] as Vec2;
    if (i < 0) return mirror(points[1], points[0]);
    if (i >= n) return mirror(points[n - 2], points[n - 1]);
    return points[i] as Vec2;
  };
  const out: Vec2[] = [];
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const pieces = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < pieces; k++) out.push(catmullRom(a, b, c, d, k / pieces));
  }
  if (!closed) out.push(points[n - 1] as Vec2);
  return out;
}

function mirror(from: Vec2 | undefined, to: Vec2 | undefined): Vec2 {
  if (!from || !to) throw new Error('A curve needs at least two points.');
  return [2 * to[0] - from[0], 2 * to[1] - from[1]];
}

function catmullRom(a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  const at = (i: 0 | 1) =>
    0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t2 + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t3);
  return [at(0), at(1)];
}

/**
 * The two edges of a band `width` wide along `line`, each offset square to the line at every
 * point (from its neighbours' direction), ready for `strip`. `from` and `to` choose a band
 * that runs beside the line rather than over it: the edging is a band from w/2 to w/2 + 0.14.
 */
export function band(line: readonly Vec2[], from: number, to: number): { left: Vec2[]; right: Vec2[] } {
  const left: Vec2[] = [];
  const right: Vec2[] = [];
  line.forEach(([x, z], i) => {
    const [px, pz] = line[Math.max(0, i - 1)] as Vec2;
    const [nx, nz] = line[Math.min(line.length - 1, i + 1)] as Vec2;
    const length = Math.hypot(nx - px, nz - pz) || 1;
    // Square to the line, to its right as it runs.
    const [sx, sz] = [-(nz - pz) / length, (nx - px) / length];
    left.push([x + sx * from, z + sz * from]);
    right.push([x + sx * to, z + sz * to]);
  });
  return { left, right };
}

/* ---------------------------------------------------------------- the pond */

/**
 * Its shore: a west lobe about 8 m across, the bench's, and a larger east lobe, joined by a
 * waist 4 m wide that the footbridge crosses. A smooth curve through these points.
 */
const POND_POINTS: readonly Vec2[] = [
  [9.5, -96.5], [11, -99.4], [14.5, -101.2], [19.5, -101.4], [24.5, -100.2], [28.6, -98.4],
  [32.2, -100.6], [38, -103.4], [45, -103.3], [50, -99.6], [51, -94.5], [47.5, -90],
  [41, -88.6], [34.5, -90.2], [28.8, -94.3], [24.5, -94.1], [19, -93.4], [13.5, -94], [10.5, -95.2],
];
export const POND_OUTLINE: readonly Vec2[] = smooth(POND_POINTS, 1.2, true);

export function inPond(x: number, z: number): boolean {
  return insideRing(x, z, POND_OUTLINE);
}

/** How far a point is from the shore (inside or out). */
export function distanceToShore(x: number, z: number): number {
  return distanceToLine(x, z, [...POND_OUTLINE, POND_OUTLINE[0] as Vec2]);
}

/* ---------------------------------------------------------------- paths */

export interface ParkPath {
  id: string;
  /** The smoothed centre line. */
  line: readonly Vec2[];
  width: number;
  /** The top of its asphalt. */
  y: number;
  closed?: boolean;
}

const RING_POINTS: readonly Vec2[] = [
  [4.5, -96.5], [6, -101.5], [10.5, -105.5], [17, -106.8], [24, -105.8], [29.5, -104.8],
  [36, -107.6], [44, -108.4], [51.5, -105.5], [55.8, -99], [55.8, -92], [52, -86.4],
  [44, -83.8], [36, -84.8], [29.5, -87.6], [23, -88.4], [16, -88.4], [9.5, -89.8], [5.6, -92.8],
];

export const BRIDGE = { x: 28.8, z0: -101.3, z1: -91.6, width: 1.7, rise: 0.38 } as const;
export const GAZEBO = { x: 66, z: -95.5 } as const;
export const TRAIL_HEAD: Vec2 = [44.2, -149.6];

const ring = smooth(RING_POINTS, 1.2, true);

export const PATHS: readonly ParkPath[] = [
  { id: 'ring', line: [...ring, ring[0] as Vec2], width: 2.4, y: RING_Y, closed: true },
  // The way in from Elm St, straight across the lawn to the ring.
  { id: 'entrance', line: [[-20, -96.5], [5, -96.5]], width: 2.6, y: PATH_Y },
  // From the plot's south-west corner, by the downtown end of Elm St, curving up to the ring.
  { id: 'south-west', line: smooth([[-20, -61], [-16, -61.4], [-10, -64.8], [-1.5, -72.5], [5.5, -82.5], [9.5, -89.6]], 1.2, false), width: 2.2, y: PATH_Y },
  // Onto the footbridge from each side.
  { id: 'bridge-north', line: [[BRIDGE.x, BRIDGE.z0 + 0.3], [29.4, -105.2]], width: BRIDGE.width, y: PATH_Y },
  { id: 'bridge-south', line: [[BRIDGE.x, BRIDGE.z1 - 0.3], [29.4, -87]], width: BRIDGE.width, y: PATH_Y },
  { id: 'gazebo', line: [[55.4, GAZEBO.z], [63.6, GAZEBO.z]], width: 2, y: PATH_Y },
  // North into the trees, winding a little, narrower: it's becoming a trail.
  {
    id: 'north',
    line: smooth([[44, -108], [43.2, -116], [45.6, -124], [42.6, -133], [44.8, -142], TRAIL_HEAD], 1.2, false),
    width: 2,
    y: PATH_Y,
  },
];

/** The two paths' mouths across the verge to Elm St's sidewalk: the only things outside the plot. */
export const MOUTHS: readonly ParkPath[] = [
  { id: 'entrance-mouth', line: [[ELM_SIDEWALK_X - 0.2, -96.5], [-20, -96.5]], width: 2.6, y: PATH_Y },
  { id: 'south-west-mouth', line: [[ELM_SIDEWALK_X - 0.2, -61], [-20, -61]], width: 2.2, y: PATH_Y },
];

/** How far a point is from the nearest path's paved edge. Negative on a path. */
export function distanceToPath(x: number, z: number, paths: readonly ParkPath[] = PATHS): number {
  let nearest = Infinity;
  for (const path of paths) nearest = Math.min(nearest, distanceToLine(x, z, path.line) - path.width / 2);
  return nearest;
}

/* ---------------------------------------------------------------- things */

/** Turn about the vertical: 0 faces south (+z), π/2 east, −π/2 west, π north. */
const S = 0;
const E = Math.PI / 2;
const W = -Math.PI / 2;
const N = Math.PI;

/**
 * Globe lamps, about one every 15–20 m of path so their pools have darkness between them
 * (DESIGN §5). Three are dead. The hero stands beside the bench on the pond's north shore.
 */
export const LAMPS: readonly { x: number; z: number; dead?: boolean }[] = [
  { x: 21.2, z: -102.7 },
  { x: -7, z: -94.8 },
  // Beside the glove's bench on the south bank, just behind the hero shot's camera: its pool
  // lights the near water, which otherwise mirrors a night sky all but black.
  { x: 16.5, z: -91.1 },
  { x: 58.4, z: -100.5, dead: true },
  { x: 40.5, z: -81.8 },
  { x: -1.2, z: -76.6, dead: true },
  { x: 47.4, z: -121 },
  { x: 40.6, z: -136.6, dead: true },
];
export const HERO_LAMP = LAMPS[0] as { x: number; z: number };

export interface Seat {
  x: number;
  z: number;
  turn: number;
}

/** Benches facing the water or the path. The first is the hero's, the second has the glove. */
export const BENCHES: readonly Seat[] = [
  { x: 18.6, z: -102.7, turn: S },
  { x: 14.6, z: -91.7, turn: N },
  { x: 41, z: -105.7, turn: S },
  { x: 61.2, z: -90.2, turn: W + 0.35 },
  { x: 41.2, z: -128.4, turn: E },
  { x: 1.8, z: -79.6, turn: N + 0.6 },
];
/** On the bench by the south shore, near its east end, palm down (DESIGN §14). */
export const GLOVE = { bench: 1, along: 0.55 } as const;

export const FOUNTAIN: Vec2 = [1.6, -93.6];
/** By the entrance, its face to Elm St. */
export const NOTICE_BOARD = { x: -16.2, z: -99.4, turn: W } as const;
export const PICNIC_TABLES: readonly Seat[] = [
  { x: 22, z: -70, turn: 0.3 },
  { x: 33.5, z: -65, turn: -0.2 },
];

/** Hedges along the Elm St side, broken for the two paths. */
export const HEDGE_X = -18.6;
export const HEDGE_RUNS: readonly [z0: number, z1: number][] = [
  [-145, -100],
  [-93, -65],
];

/** Reed beds grow just inside the shore wherever it passes through one of these, away from the benches and the bridge. */
export const REED_BEDS: readonly Rect[] = [
  { x0: 8, x1: 12.6, z0: -100, z1: -93 },
  { x0: 44, x1: 52, z0: -104, z1: -96.5 },
  { x0: 35, x1: 46, z0: -92, z1: -87 },
  { x0: 23, x1: 26.5, z0: -102, z1: -99 },
];

/* ---------------------------------------------------------------- trees */

export interface ParkTree {
  x: number;
  z: number;
  /** For a broadleaf, its scale; for a pine, its height. */
  size: number;
  turn: number;
}

const TREE_SEED = 4505;

/** Keep-outs for trees: the lamps, benches, gazebo, fountain and notice board. */
const TREE_KEEPOUTS: readonly { x: number; z: number; r: number }[] = [
  ...LAMPS.map(({ x, z }) => ({ x, z, r: 3 })),
  ...BENCHES.map(({ x, z }) => ({ x, z, r: 2.5 })),
  ...PICNIC_TABLES.map(({ x, z }) => ({ x, z, r: 3 })),
  { x: GAZEBO.x, z: GAZEBO.z, r: 6 },
  { x: FOUNTAIN[0], z: FOUNTAIN[1], r: 2.5 },
  { x: NOTICE_BOARD.x, z: NOTICE_BOARD.z, r: 2.5 },
];

/** Where the grove of pines and broadleaves begins, thickening north to the forest. */
export const GROVE_Z = -114;

function clearForTree(x: number, z: number, gap: number): boolean {
  const { x0, x1, z0, z1 } = PARK_BOUNDS;
  // A pine's branches reach a quarter of its height out from its trunk.
  if (x < x0 + 3.6 || x > x1 - 3.6 || z < z0 + 3.6 || z > z1 - 3.6) return false;
  // Clear of the hedges and the sidewalk's view in.
  if (x < HEDGE_X + 3.5) return false;
  if (inPond(x, z) || distanceToShore(x, z) < 4) return false;
  if (distanceToPath(x, z) < gap) return false;
  return TREE_KEEPOUTS.every((keep) => Math.hypot(x - keep.x, z - keep.z) > keep.r);
}

/**
 * Seeded, so every launch plants the same park. Broadleaves stand singly on the lawns and mix
 * with the pines in the grove; each tree keeps its distance from the others.
 */
function plant(): { broadleaves: ParkTree[]; pines: ParkTree[] } {
  const rng = mulberry32(TREE_SEED);
  const broadleaves: ParkTree[] = [];
  const pines: ParkTree[] = [];
  const spaced = (x: number, z: number, gap: number) =>
    [...broadleaves, ...pines].every((tree) => Math.hypot(tree.x - x, tree.z - z) > gap);
  const { x0, x1, z0, z1 } = PARK_BOUNDS;
  // The lawns: a few dozen tries, keeping the trees well apart so the park stays open.
  for (let i = 0; i < 160 && broadleaves.length < 22; i++) {
    const x = x0 + rng() * (x1 - x0);
    const z = GROVE_Z + 2 + rng() * (z1 - GROVE_Z - 2);
    const [size, turn] = [0.95 + rng() * 0.35, rng()];
    if (clearForTree(x, z, 3.2) && spaced(x, z, 9)) broadleaves.push({ x, z, size, turn });
  }
  // The grove, denser the further north.
  for (let i = 0; i < 700 && pines.length < 46; i++) {
    const x = x0 + rng() * (x1 - x0);
    const z = z0 + rng() * (GROVE_Z - z0);
    const [height, turn, kind, keep] = [8 + rng() * 5, rng(), rng(), rng()];
    const north = (GROVE_Z - z) / (GROVE_Z - z0);
    if (keep > 0.35 + 0.65 * north) continue;
    if (!clearForTree(x, z, 2.2) || !spaced(x, z, 4.2)) continue;
    if (kind < 0.25) broadleaves.push({ x, z, size: 1 + 0.3 * turn, turn });
    else pines.push({ x, z, size: height, turn });
  }
  return { broadleaves, pines };
}

export const TREES = plant();
