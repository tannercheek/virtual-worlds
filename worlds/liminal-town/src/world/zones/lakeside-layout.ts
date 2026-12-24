import { hash1 } from '../../engine/clock';
import { ROADS, ZONES, centreLine, distanceToLine, distanceToRect, distanceToRoad, type Rect, type Vec2 } from '../layout';
import { TRAIL as FOREST_TRAIL } from './forest-layout';
import { smooth } from './park-layout';

/**
 * Where the lakeside overlook's things stand (step 4.9, DESIGN §14, SPEC §9): plain data,
 * shared by the builder, the clutter, the shots and the tests. Metres; +x is east, −z is north.
 *
 * Lake Rd ends at a wet asphalt pad on the plot's north edge, with a low concrete wall along
 * the lake side, after reference 2: the pad, then the wall, then the misty water, the far pines
 * and the mountains under the warm band. An old car is parked by the wall under one lamp; a
 * second lamp stands where the road meets the pad. A coin-operated viewer looks out over the
 * wall, and a litter bin and a weathered notice board stand by the road's end. A guardrail runs
 * along Lake Rd's lake side, and pines close in on both sides of the pad and along the road.
 * The forest's trail comes on from the plot's south edge to the pad's south-east corner.
 */

export const LAKESIDE_BOUNDS = ZONES.find((zone) => zone.id === 'lakeside')?.bounds as Rect;

/* ---------------------------------------------------------------- the pad and its wall */

/** The pad stands a little proud of Lake Rd's asphalt, which ends at its south edge. */
export const PAD = { x0: 24, x1: 64, z0: LAKESIDE_BOUNDS.z0, z1: -306, top: 0.06 } as const;

/** The low wall along the pad's lake side, with short returns down both ends (ref 2). */
export const WALL = { back: PAD.z0 + 0.05, height: 0.85, thick: 0.4, cap: 0.08, capOver: 0.04, returns: 7 } as const;
/** The wall's inner face, towards the pad. */
export const WALL_FACE_Z = WALL.back + WALL.thick;

/* ---------------------------------------------------------------- things on the pad */

/** The old car, parked side on along the wall under the lamp, nose to the east. */
export const CAR = { x: 56.2, z: -325.5, turn: Math.PI / 2 } as const;

/** The two lamps (DESIGN §5: one hero light per shot). `turn` points each head out over the pad. */
export const LAMPS = {
  /** By the wall, over the car: the hero of the overlook. */
  wall: { x: 60.8, z: -328.3, turn: 0 },
  /** On the verge where Lake Rd meets the pad, its head over the road's end. */
  roadEnd: { x: 33.3, z: -303.6, turn: Math.PI / 2 },
} as const;

/** The coin-operated viewer, on a post at the wall, looking out over the lake. */
export const VIEWER = { x: 35.8, z: WALL_FACE_Z + 0.55 } as const;

/** The litter bin and the notice board, by the road's end. */
export const BIN = { x: 29.2, z: -308.4 } as const;
export const NOTICE = { x: 30.2, z: -304.6, turn: 0 } as const;

/**
 * The optional lone figure (DESIGN §11): standing at the wall left of the viewer, looking out
 * over the water, his back to the pad. Off unless the shot turns him on, and never drawn closer
 * than 15 m to the camera.
 */
export const FIGURE = { x: 42.4, z: WALL_FACE_Z + 0.4, turn: Math.PI, height: 1.78, nearest: 15 } as const;

/* ---------------------------------------------------------------- Lake Rd's guardrail */

const ROAD_LINE = centreLine(ROADS.lake, 1.5);

/** How far the guardrail stands from Lake Rd's middle: just off the paved edge, on its lake side. */
export const RAIL_OFFSET = ROADS.lake.width / 2 + 0.7;
export const RAIL = { bottom: 0.45, height: 0.32, postEvery: 2 } as const;

/**
 * The guardrail's line: Lake Rd's lake side (its left, heading to the overlook), from where the
 * road enters the plot to a few metres short of the pad, so the road's end stays open.
 */
export const GUARDRAIL: readonly Vec2[] = (() => {
  const out: Vec2[] = [];
  ROAD_LINE.forEach(([x, z], i) => {
    const [px, pz] = ROAD_LINE[Math.max(0, i - 1)] as Vec2;
    const [nx, nz] = ROAD_LINE[Math.min(ROAD_LINE.length - 1, i + 1)] as Vec2;
    const length = Math.hypot(nx - px, nz - pz) || 1;
    // Left of the way the road runs: heading north, that's west.
    const [lx, lz] = [(nz - pz) / length, -(nx - px) / length];
    const [rx, rz] = [x + lx * RAIL_OFFSET, z + lz * RAIL_OFFSET];
    if (rz < LAKESIDE_BOUNDS.z1 - 3 && rz > PAD.z1 + 3) out.push([rx, rz]);
  });
  return out;
})();

/* ---------------------------------------------------------------- the trail's last stretch */

export const TRAIL_WIDTH = 1.5;

/** On from where the forest's trail meets the plot, through the pines, to the pad's south-east corner. */
const TRAIL_START = FOREST_TRAIL[FOREST_TRAIL.length - 1] as Vec2;
const TRAIL_CURVE = smooth(
  // Heading due north at both ends, square to the plot's edge and the pad's, with the points
  // evenly spaced so the curve never doubles back on itself there.
  [TRAIL_START, [TRAIL_START[0], TRAIL_START[1] - 7], [64.8, -246], [61.6, -262], [64.4, -279], [62.4, -293], [61.4, PAD.z1 + 7], [61.4, PAD.z1]],
  1,
  false,
);
/** A short straight piece at each end, so the earth's ends lie square to the plot's edge and the pad's. */
export const TRAIL: readonly Vec2[] = [
  TRAIL_START,
  [TRAIL_START[0], TRAIL_START[1] - 0.3],
  ...TRAIL_CURVE.slice(1, -1),
  [61.4, PAD.z1 + 0.3],
  [61.4, PAD.z1],
];

/* ---------------------------------------------------------------- pines */

export interface LakesidePine {
  x: number;
  z: number;
  height: number;
  turn: number;
}

/** A pine card's crown reaches this far from its trunk at most (forest.ts). */
const CROWN = 3.6;
/** The tallest pines' lowest branches reach a little further, so they keep this far inside the plot. */
const EDGE = 4.5;

/** Pines kept off the pad, the road, the guardrail, the trail and the lamps, and inside the plot. */
function pineFits(x: number, z: number): boolean {
  const { x0, x1, z0, z1 } = LAKESIDE_BOUNDS;
  if (x < x0 + EDGE || x > x1 - EDGE || z < z0 + EDGE || z > z1 - EDGE) return false;
  if (distanceToRect(x, z, PAD) < 2.2) return false;
  // Far enough that no branch reaches over the road or the guardrail.
  if (distanceToRoad(x, z) < CROWN + 0.2) return false;
  if (distanceToLine(x, z, TRAIL) < 3) return false;
  return Object.values(LAMPS).every((lamp) => Math.hypot(x - lamp.x, z - lamp.z) > 3);
}

/**
 * Pines close in round the pad and along the road (DESIGN §14: pines framing both sides), on a
 * jittered grid that thickens near the pad, so the road runs between dark walls of trees and
 * the pad is a clearing on the shore. Seeded, so the same every launch.
 */
export function lakesidePines(): LakesidePine[] {
  const pines: LakesidePine[] = [];
  const { x0, x1, z0, z1 } = LAKESIDE_BOUNDS;
  let id = 0;
  for (let z = z0 + 2; z < z1; z += 3.4) {
    for (let x = x0 + 2; x < x1; x += 3.4) {
      id++;
      const roll = (k: number) => hash1(4909, id * 7 + k);
      // Thinner the further from the road and the pad, so the plot's far corners stay open forest.
      const near = Math.min(distanceToRoad(x, z), distanceToRect(x, z, PAD));
      if (roll(0) < (near < 16 ? 0.22 : 0.55)) continue;
      const [px, pz] = [x + (roll(1) - 0.5) * 2.8, z + (roll(2) - 0.5) * 2.8];
      if (!pineFits(px, pz)) continue;
      pines.push({ x: px, z: pz, height: 8.5 + roll(3) * 6, turn: roll(4) });
    }
  }
  return pines;
}

/* ---------------------------------------------------------------- reach */

/**
 * Beyond this the overlook isn't drawn at all, as for the park and the suburbs (D49): even the
 * thinnest fog the slider allows has taken all but a hundredth of a step there.
 */
export const LAKESIDE_REACH = 260;

export function lakesideInReach(camera: { x: number; z: number }): boolean {
  return distanceToRect(camera.x, camera.z, LAKESIDE_BOUNDS) < LAKESIDE_REACH;
}
