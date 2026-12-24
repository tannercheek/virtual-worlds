/**
 * The world map (SPEC §9): where each area sits, the roads that join them, and the lake. This
 * is plain data plus the geometry the builders and tests share, so the map can be checked
 * without drawing anything. Metres; +x is east, −z is north.
 */

export type Vec2 = readonly [x: number, z: number];

/** An area's planning bounds, from its west edge to its east and its north edge to its south. */
export interface Rect {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Every area and road stays inside this square, ±450 m (SPEC §9). */
export const WORLD_HALF = 450;

/**
 * The bare ground's height, just under the paving. The prototype's countryside sat here, so
 * roads at 0.02 and the grass never flicker through each other.
 */
export const GROUND_Y = -0.06;

/** Asphalt, painted lines and sidewalks, as in the prototype. */
export const ROAD_Y = 0.02;
export const PAINT_Y = 0.035;
export const KERB_HEIGHT = 0.15;

export type RoadId = 'main' | 'elm' | 'lake' | 'maple';

export type ZoneId =
  | 'downtown'
  | 'gas-station'
  | 'motel'
  | 'apartments'
  | 'park'
  | 'suburbs'
  | 'school'
  | 'lakeside';

export interface Zone {
  readonly id: ZoneId;
  readonly name: string;
  readonly bounds: Rect;
  /** The road the area fronts, which its driveway or path will meet. */
  readonly road: RoadId;
}

/** The areas, with SPEC §9's bounds. Downtown is built; the rest are still empty plots. */
export const ZONES: readonly Zone[] = [
  { id: 'downtown', name: 'Downtown', bounds: { x0: -90, x1: 90, z0: -40, z1: 40 }, road: 'main' },
  { id: 'gas-station', name: 'Gas station', bounds: { x0: -170, x1: -130, z0: 4, z1: 45 }, road: 'main' },
  { id: 'motel', name: 'Motel', bounds: { x0: -230, x1: -180, z0: -60, z1: -4 }, road: 'main' },
  { id: 'apartments', name: 'Apartment blocks', bounds: { x0: -110, x1: -45, z0: -150, z1: -60 }, road: 'elm' },
  { id: 'park', name: 'Park', bounds: { x0: -20, x1: 80, z0: -150, z1: -50 }, road: 'elm' },
  { id: 'suburbs', name: 'Suburbs', bounds: { x0: 95, x1: 260, z0: -60, z1: 120 }, road: 'main' },
  { id: 'school', name: 'School', bounds: { x0: -32, x1: 50, z0: 45, z1: 130 }, road: 'elm' },
  { id: 'lakeside', name: 'Lakeside overlook', bounds: { x0: -40, x1: 120, z0: -330, z1: -230 }, road: 'lake' },
];

/**
 * Landmarks seen only from far off (SPEC §6.6, §9). They're drawn in the sky, so they keep
 * their true direction and size from wherever the camera stands, but nothing is built there.
 * The mast stands beyond the edge of the land, far to the east.
 */
export const LANDMARKS = {
  waterTower: [-60, -180] as Vec2,
  radioMast: [720, -40] as Vec2,
} as const;

/** Everything else inside the world square is forest (SPEC §9). */
export const FOREST = { id: 'forest', name: 'Forest' } as const;

export interface Road {
  readonly id: RoadId;
  /** As its street signs spell it. */
  readonly name: string;
  /** Points along its centre line. A curved road bends smoothly through them. */
  readonly path: readonly Vec2[];
  readonly curved?: boolean;
  /** Two 4 m lanes (DESIGN §6). */
  readonly width: number;
  /** Where it ends without meeting another road: into the fog, or in a turning circle. */
  readonly deadEnd?: 'start' | 'end';
}

export const ROADS: Readonly<Record<RoadId, Road>> = {
  // West of the town it's Route 9; in town it's Main St. It runs out into the fog both ways.
  main: { id: 'main', name: 'MAIN ST', path: [[-WORLD_HALF, 0], [WORLD_HALF, 0]], width: 8 },
  // Its north end turns into Lake Rd. Its south end runs past the school into the forest.
  elm: { id: 'elm', name: 'ELM ST', path: [[-36, -200], [-36, 150]], width: 8, deadEnd: 'end' },
  // Winds north-east from Elm St, through the pines, to the overlook. The first two points
  // keep its start heading due north, so its paving meets Elm St's edge to edge.
  lake: {
    id: 'lake',
    name: 'LAKE RD',
    path: [
      [-36, -200], [-36, -208], [-30, -222], [-12, -236], [10, -244],
      [28, -256], [38, -274], [40, -292], [40, -306],
    ],
    curved: true,
    width: 8,
    deadEnd: 'end',
  },
  maple: { id: 'maple', name: 'MAPLE CT', path: [[170, 0], [170, 98]], width: 8, deadEnd: 'end' },
};

/** Where Maple Ct ends: a round turning circle, its far edge at z = 110 (SPEC §9). */
export const TURNING_CIRCLE = { centre: [170, 98] as Vec2, radius: 12 } as const;

/** Where two roads meet. */
export interface Junction {
  readonly at: Vec2;
  readonly roads: readonly [RoadId, RoadId];
}

export const JUNCTIONS: readonly Junction[] = [
  { at: [-36, 0], roads: ['main', 'elm'] },
  { at: [-36, -200], roads: ['elm', 'lake'] },
  { at: [170, 0], roads: ['main', 'maple'] },
];

export const SIDEWALK_WIDTH = 3;

/**
 * Raised sidewalks, in town only: Main St from downtown's west edge (where it becomes Route 9)
 * to the end of the suburbs, and Elm St from the apartments and park down to the school.
 * Maple Ct's go round its turning circle, so its builder makes them. Each run's ends sit on
 * the prototype's 1.5 m grid, so downtown's sidewalks keep exactly the corners they had.
 */
export const SIDEWALKS: readonly Rect[] = [
  { x0: -89.5, x1: -40, z0: 4, z1: 7 },
  { x0: -89.5, x1: -40, z0: -7, z1: -4 },
  { x0: -32, x1: 166, z0: 4, z1: 7 },
  { x0: 174, x1: 260.5, z0: 4, z1: 7 },
  { x0: -32, x1: 260.5, z0: -7, z1: -4 },
  { x0: -43, x1: -40, z0: 7, z1: 133 },
  { x0: -32, x1: -29, z0: 7, z1: 133 },
  { x0: -43, x1: -40, z0: -151, z1: -7 },
  { x0: -32, x1: -29, z0: -151, z1: -7 },
];

/** Where Main St stops being Route 9: the end of the sidewalks at downtown's west edge. */
export const TOWN_WEST_EDGE = -89.5;

/** Zebra crossings over Main St, either side of Elm St, as in the prototype. */
export const CROSSWALKS: readonly { x: number }[] = [{ x: -42 }, { x: -30 }];

/** Main St's double yellow line: two stripes, broken where the crossings are. */
export const MAIN_CENTRE_LINE = {
  stripes: [-0.13, 0.13],
  runs: [[-WORLD_HALF, -44], [-28, WORLD_HALF]] as const,
} as const;

/** A post with one or two street-name blades. `along` is the direction each blade runs. */
export interface StreetSign {
  readonly at: Vec2;
  readonly blades: readonly { road: RoadId | 'route9'; along: 'x' | 'z' }[];
}

export const ROUTE_9_NAME = 'ROUTE 9';

export const STREET_SIGNS: readonly StreetSign[] = [
  // On the corners away from the traffic signal's poles.
  { at: [-30.4, -5.6], blades: [{ road: 'main', along: 'x' }, { road: 'elm', along: 'z' }] },
  { at: [164.6, 5.6], blades: [{ road: 'main', along: 'x' }, { road: 'maple', along: 'z' }] },
  { at: [-41.4, -196], blades: [{ road: 'elm', along: 'z' }, { road: 'lake', along: 'x' }] },
  // Leaving town to the west, facing the traffic heading out.
  { at: [-94, -5.4], blades: [{ road: 'route9', along: 'z' }] },
];

/**
 * The lake beyond the overlook, out to z −700 (SPEC §9): its shore as a ring of points. It
 * reaches past the world square, like the mountains behind it. Step 3.3 fills it with water.
 */
export const LAKE_SHORE: readonly Vec2[] = Array.from({ length: 48 }, (_, i) => {
  const angle = (i / 48) * Math.PI * 2;
  // A slightly wobbly oval, so the shore isn't a perfect curve. Its south edge is held
  // straight just north of the overlook, which looks out over it.
  const wobble = 1 + 0.05 * Math.sin(angle * 3 + 1.1) + 0.035 * Math.sin(angle * 5 + 0.4);
  const x = 50 + Math.sin(angle) * 360 * wobble;
  const z = -505 - Math.cos(angle) * 190 * wobble;
  return [x, Math.max(-700, Math.min(-334, z))] as Vec2;
});

/* ---------------------------------------------------------------- centre lines */

/** Points along a road's centre, about every `step` metres, ready to measure or build on. */
export function centreLine(road: Road, step = 1.5): Vec2[] {
  if (!road.curved) return road.path.map(([x, z]) => [x, z] as Vec2);
  const points: Vec2[] = [];
  const p = road.path;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? mirror(p[i + 1], p[i]);
    const b = p[i] as Vec2;
    const c = p[i + 1] as Vec2;
    const d = p[i + 2] ?? mirror(p[i], p[i + 1]);
    const pieces = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < pieces; k++) points.push(catmullRom(a, b, c, d, k / pieces));
  }
  points.push(p[p.length - 1] as Vec2);
  return points;
}

/** The point past `to`, as far from it as `from` is: a curve's end keeps heading straight. */
function mirror(from: Vec2 | undefined, to: Vec2 | undefined): Vec2 {
  if (!from || !to) throw new Error('A curved road needs at least two points.');
  return [2 * to[0] - from[0], 2 * to[1] - from[1]];
}

function catmullRom(a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  const at = (i: 0 | 1) =>
    0.5 *
    (2 * b[i] +
      (c[i] - a[i]) * t +
      (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t2 +
      (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t3);
  return [at(0), at(1)];
}

/* ---------------------------------------------------------------- distances */

export function distanceToSegment(x: number, z: number, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length2 = dx * dx + dz * dz;
  const t = length2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / length2)) : 0;
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}

export function distanceToLine(x: number, z: number, points: readonly Vec2[]): number {
  let nearest = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    nearest = Math.min(nearest, distanceToSegment(x, z, points[i] as Vec2, points[i + 1] as Vec2));
  }
  return nearest;
}

/** 0 inside the rectangle. */
export function distanceToRect(x: number, z: number, r: Rect): number {
  const dx = Math.max(r.x0 - x, 0, x - r.x1);
  const dz = Math.max(r.z0 - z, 0, z - r.z1);
  return Math.hypot(dx, dz);
}

export function insideRing(x: number, z: number, ring: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i] as Vec2;
    const [xj, zj] = ring[j] as Vec2;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** 0 inside the ring. */
export function distanceToRing(x: number, z: number, ring: readonly Vec2[]): number {
  if (insideRing(x, z, ring)) return 0;
  return distanceToLine(x, z, [...ring, ring[0] as Vec2]);
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
}

const LAKE_BOX = boundsOf(LAKE_SHORE);

/** Each road's centre line, measured once. */
const LINES = Object.values(ROADS).map((road) => ({
  road,
  line: centreLine(road),
  box: boundsOf(centreLine(road)),
}));

function boundsOf(points: readonly Vec2[]): Rect {
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

/** How far a point is from the nearest paved road surface. Negative on the road. */
export function distanceToRoad(x: number, z: number): number {
  let nearest = Infinity;
  for (const { road, line, box } of LINES) {
    // Most points are far from most of Lake Rd's bends, so check its box first.
    if (distanceToRect(x, z, box) - road.width / 2 > nearest) continue;
    nearest = Math.min(nearest, distanceToLine(x, z, line) - road.width / 2);
  }
  const [cx, cz] = TURNING_CIRCLE.centre;
  return Math.min(nearest, Math.hypot(x - cx, z - cz) - TURNING_CIRCLE.radius);
}

/**
 * How far a point is from anything built or planned: an area, a road, a sidewalk or the lake.
 * 0 inside them. Hills flatten and trees stop as this gets small.
 */
export function distanceToTown(x: number, z: number): number {
  let nearest = Math.max(0, distanceToRoad(x, z) - SIDEWALK_WIDTH);
  for (const zone of ZONES) nearest = Math.min(nearest, distanceToRect(x, z, zone.bounds));
  for (const walk of SIDEWALKS) nearest = Math.min(nearest, distanceToRect(x, z, walk));
  if (nearest > 0 && distanceToRect(x, z, LAKE_BOX) < nearest) {
    nearest = Math.min(nearest, distanceToRing(x, z, LAKE_SHORE));
  }
  return nearest;
}
