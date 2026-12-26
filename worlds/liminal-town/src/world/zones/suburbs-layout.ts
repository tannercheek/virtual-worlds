import { mulberry32 } from '../../engine/clock';
import type { Facing } from '../kit';
import { GROUND_Y, TURNING_CIRCLE, ZONES, distanceToRect, type Rect, type Vec2 } from '../layout';

/**
 * Where everything in the suburbs stands (step 4.6, DESIGN §14, SPEC §9): plain data, shared by
 * the builder, its clutter and the tests. Metres; +x is east, −z is north.
 *
 * Houses line both sides of Main St east of downtown, and both sides of Maple Ct, which runs
 * south from Main St to a turning circle. Each house is described in its own frame: its front
 * wall's foot runs along local z = 0, its front faces local +z (towards its road), and local x
 * runs across it. Back yards end in board fences, and pines fill the plot's far edges.
 */

export const SUBURBS_BOUNDS = ZONES.find((zone) => zone.id === 'suburbs')?.bounds as Rect;

/** Just above the bare ground, as the park's and the apartments' lawns are. */
export const LAWN_Y = GROUND_Y + 0.02;
/** Driveways and front walks: above the lawn, below the sidewalk's top. */
export const DRIVE_Y = 0.01;
/** The ground floor, a step up from the lawn. */
export const FLOOR_Y = 0.3;
export const STOREY = 2.9;
/** A garage beside a house: 3.8 m wide, 6.5 m deep, lower than the house. */
export const GARAGE = { width: 3.8, depth: 6.5, wall: 2.7, rise: 1.1, door: { width: 2.6, height: 2.2 } } as const;
/** DESIGN §6's upper-floor window, a little lower and squarer, as a house's are. */
export const WINDOW = { width: 1.15, height: 1.3, centre: 1.55 } as const;

/** Turn about the vertical that takes a house's local +z to its facing (as `quad`'s). */
export const TURN: Record<Facing, number> = { pz: 0, px: Math.PI / 2, nz: Math.PI, nx: -Math.PI / 2 };

export type WallName = 'blueSiding' | 'beigeSiding' | 'warmStucco' | 'brownBrick';

export interface House {
  id: string;
  /** The middle of its lot's front line, where the lot meets the sidewalk. */
  x: number;
  z: number;
  facing: Facing;
  /** The lot, across and from front to back. */
  lotWidth: number;
  lotDepth: number;
  /** The front yard's depth, from the lot's front line to the house. */
  setback: number;
  /** The house itself, without its garage. */
  width: number;
  depth: number;
  storeys: 1 | 2;
  wall: WallName;
  /** `side`: the ridge runs across the front. `front`: the gable end faces the street. */
  roof: 'side' | 'front';
  /** Which side its garage is on, in local x. None if left out. */
  garage?: 1 | -1;
  /** A light by the door: on, dead, or none at all (DESIGN §14: one per few houses). */
  porch: 'lit' | 'dead' | 'none';
  chimney?: boolean;
  /** On the turning circle: its drive and walk run on past the lot to the circle's curved sidewalk. */
  onCircle?: boolean;
}

/** One lot per house, side by side. `lot` is the lot's [from, to] along its road. */
const north = (id: string, [x0, x1]: Vec2, house: Omit<House, 'id' | 'x' | 'z' | 'facing' | 'lotWidth' | 'lotDepth'>): House => ({
  id, x: (x0 + x1) / 2, z: -7, facing: 'pz', lotWidth: x1 - x0, lotDepth: 33, ...house,
});
const south = (id: string, [x0, x1]: Vec2, house: Omit<House, 'id' | 'x' | 'z' | 'facing' | 'lotWidth' | 'lotDepth'>): House => ({
  id, x: (x0 + x1) / 2, z: 7, facing: 'nz', lotWidth: x1 - x0, lotDepth: 25, ...house,
});
const west = (id: string, frontX: number, [z0, z1]: Vec2, depth: number, house: Omit<House, 'id' | 'x' | 'z' | 'facing' | 'lotWidth' | 'lotDepth'>): House => ({
  id, x: frontX, z: (z0 + z1) / 2, facing: 'px', lotWidth: z1 - z0, lotDepth: depth, ...house,
});
const east = (id: string, frontX: number, [z0, z1]: Vec2, depth: number, house: Omit<House, 'id' | 'x' | 'z' | 'facing' | 'lotWidth' | 'lotDepth'>): House => ({
  id, x: frontX, z: (z0 + z1) / 2, facing: 'nx', lotWidth: z1 - z0, lotDepth: depth, ...house,
});

/** Where Maple Ct's sidewalks end, west and east: its lots start here. */
const MAPLE_WEST = 163;
const MAPLE_EAST = 177;

export const HOUSES: readonly House[] = [
  // The north side of Main St, facing the road. Back yards run to z −40.
  north('n1', [95, 115], { setback: 8, width: 9, depth: 8, storeys: 1, wall: 'beigeSiding', roof: 'side', garage: 1, porch: 'dead' }),
  north('n2', [115, 136], { setback: 9, width: 8, depth: 9, storeys: 2, wall: 'blueSiding', roof: 'front', porch: 'lit', chimney: true }),
  north('n3', [136, 157], { setback: 7.5, width: 11, depth: 8, storeys: 1, wall: 'warmStucco', roof: 'side', garage: -1, porch: 'none' }),
  north('n4', [157, 178], { setback: 8.5, width: 8.5, depth: 9, storeys: 2, wall: 'beigeSiding', roof: 'side', porch: 'none' }),
  north('n5', [178, 199], { setback: 8, width: 10, depth: 8, storeys: 1, wall: 'brownBrick', roof: 'side', garage: 1, porch: 'lit', chimney: true }),
  north('n6', [199, 220], { setback: 9, width: 8, depth: 8.5, storeys: 2, wall: 'blueSiding', roof: 'front', porch: 'none' }),
  north('n7', [220, 240], { setback: 7.5, width: 10.5, depth: 8, storeys: 1, wall: 'beigeSiding', roof: 'side', garage: -1, porch: 'none' }),
  north('n8', [240, 260], { setback: 8.5, width: 8, depth: 9, storeys: 2, wall: 'warmStucco', roof: 'side', porch: 'dead', chimney: true }),
  // The south side, facing the road, either side of Maple Ct's mouth. Back yards run to z 32.
  south('s1', [95, 118], { setback: 8, width: 9.5, depth: 8, storeys: 1, wall: 'blueSiding', roof: 'side', garage: 1, porch: 'none' }),
  south('s2', [118, 141], { setback: 8.5, width: 8, depth: 9, storeys: 2, wall: 'beigeSiding', roof: 'front', porch: 'lit' }),
  south('s3', [141, MAPLE_WEST], { setback: 8, width: 10, depth: 8, storeys: 1, wall: 'warmStucco', roof: 'side', garage: -1, porch: 'dead' }),
  south('s4', [MAPLE_EAST, 199], { setback: 8.5, width: 8.5, depth: 9, storeys: 2, wall: 'blueSiding', roof: 'side', porch: 'none', chimney: true }),
  south('s5', [199, 220], { setback: 8, width: 10, depth: 8, storeys: 1, wall: 'beigeSiding', roof: 'side', garage: 1, porch: 'lit' }),
  south('s6', [220, 241], { setback: 9, width: 8, depth: 8.5, storeys: 2, wall: 'brownBrick', roof: 'front', porch: 'none' }),
  south('s7', [241, 260], { setback: 7.5, width: 9.5, depth: 8, storeys: 1, wall: 'warmStucco', roof: 'side', garage: -1, porch: 'none' }),
  // Maple Ct's west side, facing east across it, and the house on the turning circle's west.
  west('w1', MAPLE_WEST, [34, 57], 30, { setback: 8, width: 9, depth: 8.5, storeys: 1, wall: 'beigeSiding', roof: 'side', garage: 1, porch: 'lit' }),
  west('w2', MAPLE_WEST, [57, 82], 30, { setback: 8, width: 9.5, depth: 8, storeys: 1, wall: 'blueSiding', roof: 'side', garage: -1, porch: 'lit', chimney: true }),
  west('w3', 155, [82, 108], 24, { setback: 4, width: 9, depth: 8.5, storeys: 2, wall: 'warmStucco', roof: 'front', porch: 'dead', onCircle: true }),
  // Its east side, facing west, and the house on the circle's east.
  east('e1', MAPLE_EAST, [34, 57], 30, { setback: 8.5, width: 8, depth: 9, storeys: 2, wall: 'blueSiding', roof: 'front', porch: 'none' }),
  east('e2', MAPLE_EAST, [57, 82], 30, { setback: 8, width: 10, depth: 8, storeys: 1, wall: 'beigeSiding', roof: 'side', garage: 1, porch: 'dead' }),
  east('e3', 185, [82, 108], 24, { setback: 4, width: 9.5, depth: 8.5, storeys: 1, wall: 'brownBrick', roof: 'side', garage: -1, porch: 'lit', chimney: true, onCircle: true }),
];

export function house(id: string): House {
  const found = HOUSES.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no house called ${id}.`);
  return found;
}

/** The front yard with the hoop and the half-open garage, its light on (DESIGN §14). */
export const HOOP_HOUSE = 'w2';
/** The one window with a TV's glow, facing the turning circle. */
export const TV_HOUSE = 'e3';

/* ---------------------------------------------------------------- a house's own frame */

export interface Span {
  x0: number;
  x1: number;
}

/** The house's and its garage's spans across the front, centred together on the lot. */
export function spans(h: House): { body: Span; garage: Span | null; door: number } {
  const total = h.width + (h.garage ? GARAGE.width : 0);
  const left = -total / 2;
  if (!h.garage) return { body: { x0: -h.width / 2, x1: h.width / 2 }, garage: null, door: doorAt(h, -h.width / 2, h.width / 2) };
  const body = h.garage > 0 ? { x0: left, x1: left + h.width } : { x0: left + GARAGE.width, x1: total / 2 };
  const garage = h.garage > 0 ? { x0: left + h.width, x1: total / 2 } : { x0: left, x1: left + GARAGE.width };
  return { body, garage, door: doorAt(h, body.x0, body.x1) };
}

/** The front door: off centre, away from the garage, on a one-storey house; centred on a two-storey one. */
function doorAt(h: House, x0: number, x1: number): number {
  const middle = (x0 + x1) / 2;
  if (h.storeys === 2 || !h.garage) return middle;
  return middle - h.garage * 1.1;
}

/** Where windows can go along the front, in local x: evenly spaced, about every 2.5 m. */
export function frontSlots(h: House): number[] {
  const { body } = spans(h);
  const width = body.x1 - body.x0;
  const slots = Math.max(2, Math.floor(width / 2.5));
  return Array.from({ length: slots }, (_, i) => body.x0 + ((i + 0.5) * width) / slots);
}

/** On the ground floor, a window nearer the door than this would run into its frame. */
export const DOOR_CLEARANCE = 1.35;

/** A point in the house's frame, out in the town. */
export function toWorld(h: House, lx: number, lz: number): Vec2 {
  switch (h.facing) {
    case 'pz':
      return [h.x + lx, h.z - h.setback + lz];
    case 'nz':
      return [h.x - lx, h.z + h.setback - lz];
    case 'px':
      return [h.x - h.setback + lz, h.z - lx];
    case 'nx':
      return [h.x + h.setback - lz, h.z + lx];
  }
}

/** Which way a wall facing `local` in the house's frame faces in the town. */
export function turnFacing(h: House, local: Facing): Facing {
  const order: Facing[] = ['pz', 'px', 'nz', 'nx'];
  const steps = order.indexOf(h.facing);
  return order[(order.indexOf(local) + steps) % 4] as Facing;
}

/** A rectangle in the house's frame, as a rectangle in the town. */
export function worldRect(h: House, x0: number, x1: number, z0: number, z1: number): Rect {
  const [ax, az] = toWorld(h, x0, z0);
  const [bx, bz] = toWorld(h, x1, z1);
  return { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
}

/** The house and its garage, with its porch step, from above. */
export function footprint(h: House): Rect {
  const { body, garage } = spans(h);
  const x0 = Math.min(body.x0, garage?.x0 ?? body.x0);
  const x1 = Math.max(body.x1, garage?.x1 ?? body.x1);
  return worldRect(h, x0 - 0.5, x1 + 0.5, -h.depth - 0.5, 1.4);
}

/** The whole lot. */
export function lotRect(h: House): Rect {
  return worldRect(h, -h.lotWidth / 2, h.lotWidth / 2, -(h.lotDepth - h.setback), h.setback);
}

/** The driveway: from the garage door, or the house's side with no garage, out to the sidewalk. */
export function driveway(h: House): Rect | null {
  const { garage } = spans(h);
  if (!garage) return null;
  return worldRect(h, garage.x0 + 0.3, garage.x1 - 0.3, 0, h.setback + reach(h));
}

/**
 * How far a drive or walk runs past the lot's front line. On the circle the lot's straight
 * front leaves a wedge of lawn before the curved sidewalk; the paving runs on under it.
 */
function reach(h: House): number {
  return h.onCircle ? 3 : 0;
}

/** The front walk, from the porch step to the sidewalk. */
export function frontWalk(h: House): Rect {
  const { door } = spans(h);
  return worldRect(h, door - 0.6, door + 0.6, 1.3, h.setback + reach(h));
}

/* ---------------------------------------------------------------- lights, poles, cars */

/** Cobra lamps on Main St, alternating sides, with dark stretches between (DESIGN §5). */
export const MAIN_LAMPS: readonly { x: number; side: 1 | -1 }[] = [
  { x: 118, side: -1 },
  { x: 152, side: 1 },
  { x: 183, side: -1 },
  { x: 218, side: 1 },
  { x: 248, side: -1 },
];

/**
 * Maple Ct's one streetlight, on the turning circle's sidewalk at its far south-east side, its
 * head out over the circle, beside the house with the TV on: the hero (DESIGN §14). Near
 * enough the circle's houses that its pool and theirs read together through the fog. The
 * stem has none.
 */
export const CIRCLE_LAMP = (() => {
  const [cx, cz] = TURNING_CIRCLE.centre;
  const [x, z] = [cx + 13, cz + 4.6];
  return { x, z, turn: Math.atan2(cx - x, cz - z) };
})();

/** Wooden poles on with downtown's line along Main St's north sidewalk (its last is at 105). */
export const POLES: readonly number[] = [105, 130, 155, 180, 205, 230, 255];
export const POLE_Z = -4.5;

/** Parked in driveways, nose to the garage (DESIGN §11). Two kinds, to keep draw calls down. */
export const CARS: readonly { house: string; id: 'sedan' | 'suv' }[] = [
  { house: 'n1', id: 'sedan' },
  { house: 'n5', id: 'suv' },
  { house: 's5', id: 'sedan' },
  { house: 'e2', id: 'suv' },
  { house: 's7', id: 'suv' },
];

/* ---------------------------------------------------------------- trees */

export interface SuburbTree {
  x: number;
  z: number;
  size: number;
  /** A share of a half turn, for the leaf cards. */
  turn: number;
}

/**
 * Where pines grow thick behind the back fences, at the plot's edges, as the forest begins.
 * Kept 3 m inside the plot, so no pine's boughs reach past it.
 */
export const WOODS: readonly Rect[] = [
  { x0: 98, x1: 257, z0: -57, z1: -44 },
  { x0: 98, x1: 129, z0: 36, z1: 117 },
  { x0: 211, x1: 257, z0: 36, z1: 117 },
  { x0: 129, x1: 211, z0: 114.5, z1: 117 },
];

const TREE_SEED = 4601;

/** Every lot's yard trees (a street tree out front on every other lot, one out back), and the woods. */
function plant(): { broadleaves: SuburbTree[]; pines: SuburbTree[] } {
  const rng = mulberry32(TREE_SEED);
  const broadleaves: SuburbTree[] = [];
  const pines: SuburbTree[] = [];
  HOUSES.forEach((h, i) => {
    const { body, garage } = spans(h);
    // Out front, on the side away from the garage, clear of the walk.
    if (i % 2 === 0) {
      const away = garage ? -(h.garage ?? 1) : i % 4 === 0 ? 1 : -1;
      const edge = away > 0 ? Math.max(body.x1, garage?.x1 ?? body.x1) : Math.min(body.x0, garage?.x0 ?? body.x0);
      const room = h.lotWidth / 2 - Math.abs(edge);
      // Its crown is up to 2 m across each way: kept inside the lot.
      const lx = edge + away * Math.min(room - 2.4, 2.6);
      const [x, z] = toWorld(h, lx, h.setback * 0.55);
      broadleaves.push({ x, z, size: 0.85 + rng() * 0.3, turn: rng() });
    }
    // Out back, a little off the middle.
    const [bx, bz] = toWorld(h, (rng() - 0.5) * h.lotWidth * 0.5, -h.depth - 6 - rng() * 4);
    (i % 3 === 1 ? pines : broadleaves).push({ x: bx, z: bz, size: i % 3 === 1 ? 7 + rng() * 3 : 0.9 + rng() * 0.35, turn: rng() });
  });
  for (const area of WOODS) {
    const count = Math.round(((area.x1 - area.x0) * (area.z1 - area.z0)) / 55);
    for (let tries = 0, planted = 0; tries < count * 4 && planted < count; tries++) {
      const x = area.x0 + rng() * (area.x1 - area.x0);
      const z = area.z0 + rng() * (area.z1 - area.z0);
      const size = 8 + rng() * 6;
      if (pines.some((pine) => Math.hypot(pine.x - x, pine.z - z) < 3.4)) continue;
      if (HOUSES.some((h) => distanceToRect(x, z, footprint(h)) < 3)) continue;
      // A pine's flat top card reaches 0.3 of its height out at the corners (forest.ts).
      const { x0, x1, z0, z1 } = SUBURBS_BOUNDS;
      if (Math.min(x - x0, x1 - x, z - z0, z1 - z) < size * 0.3 + 0.2) continue;
      pines.push({ x, z, size, turn: rng() });
      planted++;
    }
  }
  return { broadleaves, pines };
}

export const TREES = plant();

/* ---------------------------------------------------------------- the hero yard */

/** In the hoop house's frame: the hoop beside the driveway, the bike dropped on the lawn. */
export const HOOP = { lx: -6.45, lz: 3.6 } as const;
export const BIKE = { lx: -1.4, lz: 4.3, turn: 0.5 } as const;
